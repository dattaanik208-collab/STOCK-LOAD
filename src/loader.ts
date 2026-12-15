import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { REPORT_DIR } from "./config.js";
import { db } from "./db.js";
import { parseFile, ParsedRow } from "./parse.js";

export interface LoadSummary {
  runId: number;
  fileName: string;
  total: number;
  loaded: number;
  corrected: number;
  skipped: number;
  reportPath: string;
  rows: Pick<ParsedRow, "row" | "sku" | "status" | "note">[];
}

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/**
 * Loads the client file into the items table.
 * Idempotent: items are UPSERTed by (company_id, sku) and quantity is SET,
 * never added, so loading the same file twice leaves the database identical
 * and produces the same loaded/corrected/skipped counts.
 */
export function runLoad(
  filePath: string,
  companyId: string,
  onProgress?: (done: number, total: number) => void
): LoadSummary {
  const buf = fs.readFileSync(filePath);
  const fileHash = crypto.createHash("sha256").update(buf).digest("hex");
  const fileName = path.basename(filePath);
  const { rows } = parseFile(filePath);
  const now = new Date().toISOString();

  const insertRun = db.prepare(
    "INSERT INTO load_runs (company_id, file_name, file_hash, started_at) VALUES (?, ?, ?, ?)"
  );
  const upsertItem = db.prepare(`
    INSERT INTO items (company_id, sku, name, unit, quantity, location, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (company_id, sku) DO UPDATE SET
      name = excluded.name, unit = excluded.unit, quantity = excluded.quantity,
      location = excluded.location, updated_at = excluded.updated_at
  `);
  const insertRow = db.prepare(
    "INSERT INTO load_rows (run_id, row_number, sku, status, note) VALUES (?, ?, ?, ?, ?)"
  );
  const finishRun = db.prepare(
    "UPDATE load_runs SET finished_at = ?, loaded = ?, corrected = ?, skipped = ? WHERE id = ?"
  );

  let runId = 0;
  const counts = { loaded: 0, corrected: 0, skipped: 0 };

  // One transaction: either the whole file is loaded or nothing is (safe to retry)
  db.exec("BEGIN");
  try {
    runId = Number(insertRun.run(companyId, fileName, fileHash, now).lastInsertRowid);
    rows.forEach((r, i) => {
      if (r.status !== "skipped") {
        upsertItem.run(companyId, r.sku, r.name, r.unit, r.quantity, r.location, now);
      }
      insertRow.run(runId, r.row, r.sku, r.status, r.note);
      counts[r.status]++;
      onProgress?.(i + 1, rows.length);
    });
    finishRun.run(new Date().toISOString(), counts.loaded, counts.corrected, counts.skipped, runId);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  // Row-by-row report: one line per data row
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const reportPath = path.join(REPORT_DIR, `load-report-run-${runId}.csv`);
  const lines = ["row,item_code,status,note"].concat(
    rows.map((r) => [r.row, csvCell(r.sku), r.status, csvCell(r.note)].join(","))
  );
  fs.writeFileSync(reportPath, lines.join("\n") + "\n");

  return {
    runId, fileName, total: rows.length, ...counts, reportPath,
    rows: rows.map(({ row, sku, status, note }) => ({ row, sku, status, note })),
  };
}

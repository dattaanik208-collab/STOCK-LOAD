import fs from "node:fs";
import * as XLSX from "xlsx";

export type RowStatus = "loaded" | "corrected" | "skipped";

export interface ParsedRow {
  row: number; // row number as shown in Excel
  status: RowStatus;
  note: string; // what was fixed, or why it was skipped
  sku: string;
  name: string;
  quantity: number;
  unit: string | null;
  location: string | null;
}

export interface ParsedFile {
  headers: string[];
  rows: ParsedRow[];
}

// Header names the client file might use. Add more here after running `npm run inspect`.
const ALIASES: Record<"sku" | "name" | "quantity" | "unit" | "location", string[]> = {
  sku: ["sku", "item code", "itemcode", "code", "item no", "part no", "part number", "product code"],
  name: ["name", "item name", "item", "description", "product", "product name"],
  quantity: ["qty", "quantity", "stock", "on hand", "qty on hand", "closing stock", "balance"],
  unit: ["unit", "uom", "unit of measure"],
  location: ["location", "bin", "site", "warehouse", "store"],
};

const UNIT_MAP: Record<string, string> = {
  pc: "PCS", pcs: "PCS", piece: "PCS", pieces: "PCS", nos: "PCS", no: "PCS", each: "PCS", ea: "PCS",
  kg: "KG", kgs: "KG", kilogram: "KG", kilograms: "KG",
  g: "G", gm: "G", gms: "G", gram: "G", grams: "G",
  l: "L", ltr: "L", ltrs: "L", litre: "L", litres: "L", liter: "L", liters: "L",
  m: "M", mtr: "M", mtrs: "M", meter: "M", meters: "M", metre: "M", metres: "M",
  box: "BOX", boxes: "BOX", pkt: "PACK", pack: "PACK", packs: "PACK",
};

const norm = (v: unknown) =>
  String(v ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

function findColumns(rows: unknown[][]) {
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const cells = rows[i].map(norm);
    const col: Partial<Record<keyof typeof ALIASES, number>> = {};
    for (const key of Object.keys(ALIASES) as (keyof typeof ALIASES)[]) {
      const idx = cells.findIndex((c) => ALIASES[key].includes(c));
      if (idx >= 0) col[key] = idx;
    }
    if (col.sku !== undefined && col.quantity !== undefined) {
      return { headerIndex: i, col };
    }
  }
  throw new Error(
    "Could not find a header row with an item code/SKU column and a quantity column. " +
      "Run `npm run inspect <file>` and add the real column names to ALIASES in src/parse.ts."
  );
}

function parseQuantity(raw: unknown): { value: number | null; fixed: boolean; why?: string } {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return { value: null, fixed: false, why: "quantity is not a number" };
    return { value: raw, fixed: false };
  }
  const text = clean(raw);
  if (text === "") return { value: null, fixed: false, why: "quantity is missing" };
  const stripped = text.replace(/,/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(stripped)) {
    return { value: null, fixed: false, why: `quantity "${text}" is not a number` };
  }
  return { value: Number(stripped), fixed: true };
}

export function parseFile(filePath: string): ParsedFile {
  const wb = XLSX.read(fs.readFileSync(filePath), { type: "buffer" });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) throw new Error("The file has no sheets");

  const range = XLSX.utils.decode_range(sheet["!ref"] ?? "A1");
  const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: true,
  });

  const { headerIndex, col } = findColumns(grid);
  const headers = grid[headerIndex].map((h) => clean(h));
  const firstSeen = new Map<string, number>(); // sku -> first row number
  const out: ParsedRow[] = [];

  for (let i = headerIndex + 1; i < grid.length; i++) {
    const cells = grid[i];
    if (cells.every((c) => clean(c) === "")) continue; // blank spacer row, not a data row

    const rowNo = range.s.r + i + 1;
    const fixes: string[] = [];
    const skip = (note: string, sku = ""): void => {
      out.push({ row: rowNo, status: "skipped", note, sku, name: "", quantity: 0, unit: null, location: null });
    };

    // SKU
    const rawSku = clean(cells[col.sku!]);
    if (rawSku === "") { skip("item code is missing"); continue; }
    const sku = rawSku.toUpperCase();
    if (sku !== clean(cells[col.sku!])) fixes.push("item code upper-cased");
    if (String(cells[col.sku!]) !== rawSku) fixes.push("item code spaces tidied");

    // Duplicate inside the same file: first occurrence wins, so reruns give identical results
    const first = firstSeen.get(sku);
    if (first !== undefined) { skip(`duplicate of row ${first}`, sku); continue; }

    // Quantity
    const q = parseQuantity(cells[col.quantity!]);
    if (q.value === null) { skip(q.why!, sku); continue; }
    if (q.value < 0) { skip(`quantity ${q.value} is negative`, sku); continue; }
    if (q.fixed) fixes.push("quantity converted from text to number");

    // Name
    let name = col.name !== undefined ? clean(cells[col.name]) : "";
    if (name === "") { name = sku; fixes.push("name missing, used item code"); }
    else if (col.name !== undefined && String(cells[col.name]) !== name) fixes.push("name spaces tidied");

    // Unit
    let unit: string | null = null;
    if (col.unit !== undefined) {
      const rawUnit = clean(cells[col.unit]);
      if (rawUnit !== "") {
        const mapped = UNIT_MAP[rawUnit.toLowerCase()] ?? rawUnit.toUpperCase();
        if (mapped !== rawUnit) fixes.push(`unit "${rawUnit}" -> "${mapped}"`);
        unit = mapped;
      }
    }

    const location = col.location !== undefined ? clean(cells[col.location]) || null : null;

    firstSeen.set(sku, rowNo);
    out.push({
      row: rowNo,
      status: fixes.length ? "corrected" : "loaded",
      note: fixes.length ? fixes.join("; ") : "ok",
      sku, name, quantity: q.value, unit, location,
    });
  }

  return { headers, rows: out };
}

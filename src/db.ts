// Uses Node 22's built-in SQLite so there is nothing extra to install.
// To move to PostgreSQL later, only this file and loader.ts's SQL need to change.
import { DatabaseSync } from "node:sqlite";
import { DB_FILE } from "./config.js";

export const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS items (
    company_id TEXT NOT NULL,
    sku        TEXT NOT NULL,
    name       TEXT NOT NULL,
    unit       TEXT,
    quantity   REAL NOT NULL,
    location   TEXT,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (company_id, sku)
  );

  CREATE TABLE IF NOT EXISTS load_runs (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id  TEXT NOT NULL,
    file_name   TEXT NOT NULL,
    file_hash   TEXT NOT NULL,
    started_at  TEXT NOT NULL,
    finished_at TEXT,
    loaded      INTEGER NOT NULL DEFAULT 0,
    corrected   INTEGER NOT NULL DEFAULT 0,
    skipped     INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS load_rows (
    run_id     INTEGER NOT NULL REFERENCES load_runs(id),
    row_number INTEGER NOT NULL,
    sku        TEXT,
    status     TEXT NOT NULL CHECK (status IN ('loaded','corrected','skipped')),
    note       TEXT NOT NULL,
    PRIMARY KEY (run_id, row_number)
  );
`);

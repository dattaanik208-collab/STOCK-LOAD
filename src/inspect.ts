// "Start here" step: show the client file's column names and first five rows.
import fs from "node:fs";
import * as XLSX from "xlsx";

const file = process.argv[2];
if (!file) { console.error("Usage: npm run inspect -- <path to client data file>"); process.exit(1); }

const wb = XLSX.read(fs.readFileSync(file), { type: "buffer" });
console.log("Sheets:", wb.SheetNames.join(", "));
const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: null });
console.log("Total rows (including header):", grid.length);
console.log("\nColumn names / first rows:");
console.table(grid.slice(0, 6).map((r) => Object.fromEntries(r.map((c, i) => [`col${i + 1}`, c]))));

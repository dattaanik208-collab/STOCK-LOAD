// Prints what is in the database - use it to prove that loading twice gives the same data.
import { createHash } from "node:crypto";
import { db } from "./db.js";

const items = db.prepare("SELECT company_id, sku, name, unit, quantity, location FROM items ORDER BY sku").all();
const digest = createHash("sha256").update(JSON.stringify(items)).digest("hex").slice(0, 12);
console.log(`items in database: ${items.length}   data fingerprint: ${digest}`);
console.log("\nload runs:");
console.table(db.prepare("SELECT id, file_name, loaded, corrected, skipped FROM load_runs ORDER BY id").all());

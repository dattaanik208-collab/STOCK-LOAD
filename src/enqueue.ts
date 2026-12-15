import path from "node:path";
import { Queue, QueueEvents } from "bullmq";
import { connection, DEFAULT_COMPANY_ID, LoadJobData, QUEUE_NAME } from "./config.js";
import type { LoadSummary } from "./loader.js";

const file = process.argv[2];
if (!file) {
  console.error("Usage: npm run load -- <path to client data file>");
  process.exit(1);
}

const queue = new Queue<LoadJobData, LoadSummary>(QUEUE_NAME, { connection });
const events = new QueueEvents(QUEUE_NAME, { connection });

const job = await queue.add(
  "load-client-file",
  { filePath: path.resolve(file), companyId: DEFAULT_COMPANY_ID },
  { attempts: 1, removeOnComplete: 100, removeOnFail: 100 }
);
console.log(`Queued job ${job.id}. Make sure "npm run worker" is running...`);

const summary = (await job.waitUntilFinished(events, 120_000)) as LoadSummary;

console.log("\nROW-BY-ROW REPORT");
console.log("row | item code | status | note");
for (const r of summary.rows) console.log(`${r.row} | ${r.sku || "-"} | ${r.status} | ${r.note}`);
console.log(
  `\nTotal ${summary.total}: ${summary.loaded} loaded, ${summary.corrected} corrected, ${summary.skipped} skipped`
);
console.log(`Report file: ${summary.reportPath}`);

await events.close();
await queue.close();

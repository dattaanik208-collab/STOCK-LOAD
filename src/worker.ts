import { Job, Worker } from "bullmq";
import { connection, LoadJobData, QUEUE_NAME } from "./config.js";
import { runLoad, LoadSummary } from "./loader.js";

const worker = new Worker<LoadJobData, LoadSummary>(
  QUEUE_NAME,
  async (job: Job<LoadJobData, LoadSummary>) => {
    console.log(`[worker] job ${job.id} started: ${job.data.filePath}`);
    let lastPct = -1;
    const summary = runLoad(job.data.filePath, job.data.companyId, (done, total) => {
      const pct = Math.floor((done / total) * 100);
      if (pct !== lastPct) { lastPct = pct; void job.updateProgress(pct); }
    });
    console.log(
      `[worker] job ${job.id} done: ${summary.loaded} loaded, ${summary.corrected} corrected, ${summary.skipped} skipped`
    );
    return summary;
  },
  { connection, concurrency: 1 }
);

worker.on("failed", (job, err) => console.error(`[worker] job ${job?.id} failed: ${err.message}`));
worker.on("error", (err) => console.error("[worker] error:", err.message));
console.log(`[worker] waiting for jobs on queue "${QUEUE_NAME}"... (Ctrl+C to stop)`);

process.on("SIGINT", async () => { await worker.close(); process.exit(0); });

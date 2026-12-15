export const QUEUE_NAME = "stock-load";

// BullMQ needs maxRetriesPerRequest: null for workers
export const connection = {
  host: process.env.REDIS_HOST ?? "127.0.0.1",
  port: Number(process.env.REDIS_PORT ?? 6379),
  maxRetriesPerRequest: null as null,
};

export const DB_FILE = process.env.DB_FILE ?? "stockroom.db";
export const REPORT_DIR = process.env.REPORT_DIR ?? "reports";
// The client file belongs to one company (company-scoped schema)
export const DEFAULT_COMPANY_ID = process.env.COMPANY_ID ?? "zenmark";

export interface LoadJobData {
  filePath: string;
  companyId: string;
}

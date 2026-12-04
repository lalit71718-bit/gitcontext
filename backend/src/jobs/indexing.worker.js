import { Worker } from "bullmq";
import { db } from "../config/db.js";
import { createRedisConnection } from "../config/redis.js";
import { INDEXING_QUEUE } from "../queues/indexing.queue.js";
import { indexRepository } from "../services/indexing.service.js";

// Runs as its own process, so slow work never blocks the API
const worker = new Worker(INDEXING_QUEUE, (job) => indexRepository(job.data.repositoryId), {
  connection: createRedisConnection(),
  concurrency: 1, // one at a time, so two jobs never rewrite the same repository
});

worker.on("completed", (job, result) => console.log(`Indexed ${job.data.repositoryId}`, result));
worker.on("failed", (job, error) => console.error(`Indexing failed for ${job?.data.repositoryId}: ${error.message}`));

console.log("Indexing worker started");

async function shutdown() {
  await worker.close();
  await db.$disconnect();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

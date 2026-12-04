import { Queue } from "bullmq";
import { env } from "../config/env.js";
import { createRedisConnection } from "../config/redis.js";
import { indexRepository } from "../services/indexing.service.js";
import { ApiError } from "../utils/apiError.js";
import { createInlineRunner } from "./inline.runner.js";

export const INDEXING_QUEUE = "repository-indexing";

let queue; // created on first use, so the API can start without Redis
const runInline = createInlineRunner(indexRepository);

export async function enqueueIndexing(repositoryId) {
  if (env.indexingMode === "inline") return runInline(repositoryId);

  queue ??= new Queue(INDEXING_QUEUE, { connection: createRedisConnection() });

  const job = queue.add(
    "index",
    { repositoryId },
    { attempts: 3, backoff: { type: "exponential", delay: 5000 }, removeOnComplete: 100, removeOnFail: 100 }
  );
  // Without a time limit the request would hang while Redis is down
  let timer;
  const timeout = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new ApiError(503, "Job queue is unavailable")), 3000);
  });
  try {
    await Promise.race([job, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

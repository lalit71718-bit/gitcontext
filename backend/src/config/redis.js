import { Redis } from "ioredis";
import { env } from "./env.js";

// BullMQ requires maxRetriesPerRequest to be null
export function createRedisConnection() {
  const connection = new Redis(env.redisUrl, { maxRetriesPerRequest: null });
  connection.on("error", (error) => console.error("Redis error:", error.message));
  return connection;
}

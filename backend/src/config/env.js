import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// Load backend/.env into process.env (existing variables are not overwritten)
const envPath = fileURLToPath(new URL("../../.env", import.meta.url));
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

// Fail fast on missing settings and weak secrets
const missing = ["DATABASE_URL", "JWT_SECRET", "ENCRYPTION_KEY"].filter(
  (name) => !process.env[name]?.trim()
);
if (missing.length > 0) {
  throw new Error(`Missing environment variables: ${missing.join(", ")}`);
}
for (const name of ["JWT_SECRET", "ENCRYPTION_KEY"]) {
  if (process.env[name].length < 32) {
    throw new Error(`${name} must be at least 32 characters long`);
  }
}

const port = Number(process.env.PORT || 8000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`PORT must be a number from 1 to 65535, got "${process.env.PORT}"`);
}

// "queue" uses Redis and the worker. "inline" indexes inside the API process.
const indexingMode = process.env.INDEXING_MODE || "queue";
if (!["queue", "inline"].includes(indexingMode)) {
  throw new Error(`INDEXING_MODE must be "queue" or "inline", got "${indexingMode}"`);
}

// A trailing slash would stop the browser address from matching in CORS
const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || "development",
  port,
  frontendUrl,
  aiService: Object.freeze({
    url: process.env.AI_SERVICE_URL || "http://localhost:8001",
    key: process.env.AI_SERVICE_KEY || "",
  }),
  databaseUrl: process.env.DATABASE_URL,
  indexingMode,
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  jwtSecret: process.env.JWT_SECRET,
  encryptionKey: process.env.ENCRYPTION_KEY,
  google: Object.freeze({
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    callbackUrl: process.env.GOOGLE_CALLBACK_URL || `${frontendUrl}/auth/google/callback`,
  }),
  github: Object.freeze({
    clientId: process.env.GITHUB_CLIENT_ID || "",
    clientSecret: process.env.GITHUB_CLIENT_SECRET || "",
    webhookSecret: process.env.GITHUB_WEBHOOK_SECRET || "",
    callbackUrl: process.env.GITHUB_CALLBACK_URL || `${frontendUrl}/github/callback`,
  }),
});

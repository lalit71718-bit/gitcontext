// Runs a PostgreSQL database inside the project, for development only (no Docker needed)
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";
import { env } from "../src/config/env.js";

const url = new URL(env.databaseUrl);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) {
  console.error("DATABASE_URL does not point to this computer, so no local database was started.");
  process.exit(1);
}

const dataDir = fileURLToPath(new URL("../data/postgres", import.meta.url));
const databaseName = url.pathname.slice(1);

const postgres = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  port: Number(url.port || 5432),
  persistent: true, // keep the data after stopping
  authMethod: "scram-sha-256",
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=localhost"], // reachable from this computer only
});

// The first run creates the database files
if (!existsSync(`${dataDir}/PG_VERSION`)) await postgres.initialise();
await postgres.start();

const client = postgres.getPgClient();
await client.connect();
const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [databaseName]);
await client.end();
if (found.rowCount === 0) await postgres.createDatabase(databaseName);

console.log(`Local database "${databaseName}" is ready. Keep this window open. Press Ctrl+C to stop.`);

async function stop() {
  await postgres.stop();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 60_000); // keeps the script running

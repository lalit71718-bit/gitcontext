import app from "./app.js";
import { db } from "./config/db.js";
import { env } from "./config/env.js";
import { failInterruptedIndexing } from "./services/indexing.service.js";

// Express 5 passes startup errors (such as a busy port) to this callback
const server = app.listen(env.port, (error) => {
  if (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
  console.log(`GitContext server running on port ${env.port} (${env.nodeEnv})`);
  // Only after the port is ours, so a second copy cannot disturb a running one
  if (env.indexingMode === "inline") {
    console.log("Indexing runs inside this process (no Redis)");
    failInterruptedIndexing().catch((error) => console.error("Could not reset old jobs:", error.message));
  }
});

// Finish open requests and close the database before exiting
function shutdown() {
  server.close(async () => {
    await db.$disconnect();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error.middleware.js";
import { apiLimiter } from "./middlewares/rateLimit.middleware.js";
import routes from "./routes/index.js";

const app = express();

// A host such as Render puts one proxy in front of the app. This gives the rate limit the visitor's real address.
if (env.nodeEnv === "production") app.set("trust proxy", 1);

app.use(helmet());
app.use(cors({ origin: env.frontendUrl }));
// GitHub webhooks are larger than normal requests, and their raw bytes are needed for the signature
app.use("/api/github/webhook", express.json({ limit: "5mb", verify: (request, response, buffer) => (request.rawBody = buffer) }));
app.use(express.json({ limit: "100kb" }));
if (env.nodeEnv !== "test") app.use(morgan("dev"));

app.get("/api/health", (request, response) => {
  response.status(200).json({ success: true, message: "GitContext backend is running", environment: env.nodeEnv });
});

app.use("/api", apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

export default app;

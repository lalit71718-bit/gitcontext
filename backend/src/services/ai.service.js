import http from "node:http";
import https from "node:https";
import { env } from "../config/env.js";
import { ApiError } from "../utils/apiError.js";

const MINUTE = 60 * 1000;

// node:http is used because fetch gives up after 5 minutes, and indexing can take longer
function send(method, path, body, timeout) {
  const url = new URL(path, env.aiService.url);
  const payload = body ? JSON.stringify(body) : "";
  const transport = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = transport.request(
      url,
      {
        method,
        headers: {
          "X-Service-Key": env.aiService.key,
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(payload),
        },
        signal: AbortSignal.timeout(timeout),
      },
      (response) => {
        const parts = [];
        response.on("data", (part) => parts.push(part));
        response.on("error", reject);
        response.on("end", () => resolve({ status: response.statusCode, text: Buffer.concat(parts).toString("utf8") }));
      }
    );
    request.on("error", reject);
    request.end(payload);
  });
}

async function aiRequest(method, path, body, timeout = MINUTE) {
  if (!env.aiService.key) throw new ApiError(503, "AI service is not configured");

  let response;
  try {
    response = await send(method, path, body, timeout);
  } catch {
    throw new ApiError(503, "AI service is unavailable");
  }

  let data = null;
  try {
    data = response.text ? JSON.parse(response.text) : null;
  } catch {
    throw new ApiError(502, "AI service sent an unreadable response");
  }
  if (response.status < 300) return data;

  // Busy and "not configured" messages are useful to the user. Other failures stay in the logs.
  if ([429, 503].includes(response.status) && typeof data?.detail === "string") {
    throw new ApiError(response.status, data.detail);
  }
  console.error(`AI service ${method} ${path} failed with ${response.status}`);
  throw new ApiError(502, "AI service request failed");
}

export const indexFiles = (repositoryId, files) =>
  aiRequest("POST", "/index/files", { repo_id: repositoryId, files }, 30 * MINUTE);

export const askQuestion = (repositoryId, question, { history = [], activity = "" } = {}) =>
  aiRequest("POST", "/ask", { repo_id: repositoryId, question, history, activity }, 5 * MINUTE);

// A review makes several model calls, so it gets more time
export const reviewCode = (repositoryId) => aiRequest("POST", "/review", { repo_id: repositoryId }, 20 * MINUTE);

export const getGraph = (repositoryId) =>
  aiRequest("GET", `/repositories/${encodeURIComponent(repositoryId)}/graph`);

export const getStack = (repositoryId) =>
  aiRequest("GET", `/repositories/${encodeURIComponent(repositoryId)}/stack`);

export const explainArea = (repositoryId, area, technology = "") =>
  aiRequest("POST", "/explain", { repo_id: repositoryId, area, technology }, 5 * MINUTE);

export const deleteIndex = (repositoryId) =>
  aiRequest("DELETE", `/repositories/${encodeURIComponent(repositoryId)}`);

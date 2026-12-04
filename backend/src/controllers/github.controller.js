import { env } from "../config/env.js";
import * as githubService from "../services/github.service.js";
import { handlePush } from "../services/webhook.service.js";
import { ApiError } from "../utils/apiError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { isValidSignature } from "../utils/crypto.js";

export function getAuthUrl(request, response) {
  sendSuccess(response, { url: githubService.getAuthorizationUrl(request.user.id) });
}

export async function connect(request, response) {
  sendSuccess(response, await githubService.connectAccount(request.user.id, request.valid.body));
}

export async function disconnect(request, response) {
  await githubService.disconnectAccount(request.user.id);
  response.status(204).end();
}

export async function listRepositories(request, response) {
  sendSuccess(response, await githubService.listGithubRepositories(request.user.id, request.valid.query));
}

export async function webhook(request, response) {
  if (!env.github.webhookSecret) throw new ApiError(503, "Webhooks are not configured");
  if (!isValidSignature(request.rawBody, request.get("x-hub-signature-256"), env.github.webhookSecret)) {
    throw new ApiError(401, "Invalid webhook signature");
  }
  const result = request.get("x-github-event") === "push" ? await handlePush(request.body) : { queued: 0 };
  sendSuccess(response, result, 202);
}

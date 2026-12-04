import { env } from "./env.js";
import { ApiError } from "../utils/apiError.js";

export const githubConfig = Object.freeze({
  apiUrl: "https://api.github.com",
  authorizeUrl: "https://github.com/login/oauth/authorize",
  tokenUrl: "https://github.com/login/oauth/access_token",
  scope: "repo read:user user:email",
});

export function assertGithubConfigured() {
  if (!env.github.clientId || !env.github.clientSecret) {
    throw new ApiError(503, "GitHub integration is not configured on the server");
  }
}

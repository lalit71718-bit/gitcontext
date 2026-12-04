import { db } from "../config/db.js";
import { env } from "../config/env.js";
import { assertGithubConfigured, githubConfig } from "../config/github.js";
import { ApiError } from "../utils/apiError.js";
import { decrypt, encrypt } from "../utils/crypto.js";
import { signToken, verifyToken } from "../utils/tokens.js";

const encodePath = (path) => path.split("/").map(encodeURIComponent).join("/");
export const repoPath = (fullName) => `/repos/${encodePath(fullName)}`;

// All calls to the GitHub REST API go through here
export async function githubRequest(token, path, query) {
  const url = new URL(`${githubConfig.apiUrl}${path}`);
  for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, value);

  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "gitcontext",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    signal: AbortSignal.timeout(15000),
  });
  if (response.ok) return response.json();

  const rateLimited =
    response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0");
  if (rateLimited) throw new ApiError(429, "GitHub rate limit reached, try again later");
  if (response.status === 401) throw new ApiError(400, "GitHub connection expired, please reconnect");
  if (response.status === 404) throw new ApiError(404, "Not found on GitHub");
  throw new ApiError(502, `GitHub request failed (${response.status})`);
}

export async function getToken(userId) {
  const account = await db.githubAccount.findUnique({ where: { userId } });
  if (!account) throw new ApiError(400, "Connect your GitHub account first");
  return decrypt(account.encryptedToken, env.encryptionKey);
}

export function getGithubUrl(state) {
  assertGithubConfigured();
  const url = new URL(githubConfig.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: env.github.clientId,
    redirect_uri: env.github.callbackUrl,
    scope: githubConfig.scope,
    state,
  });
  return url.toString();
}

export async function exchangeGithubCode(code) {
  assertGithubConfigured();
  const response = await fetch(githubConfig.tokenUrl, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.github.clientId,
      client_secret: env.github.clientSecret,
      code,
      redirect_uri: env.github.callbackUrl,
    }),
    signal: AbortSignal.timeout(15000),
  });
  const body = await response.json();
  if (!body.access_token) throw new ApiError(400, "GitHub authorization failed");
  return body.access_token;
}

// Only an email that GitHub has verified may identify an account
export async function getGithubIdentity(token) {
  const profile = await githubRequest(token, "/user");
  const emails = await githubRequest(token, "/user/emails");
  const primary = emails.find((item) => item.primary && item.verified);
  if (!primary) throw new ApiError(400, "Verify your primary email on GitHub, then try again");
  return {
    identity: { id: String(profile.id), email: primary.email.toLowerCase(), name: profile.name || profile.login },
    username: profile.login,
  };
}

// "state" ties the GitHub connection to the user who started it
export const getAuthorizationUrl = (userId) => getGithubUrl(signToken(userId, "github-oauth", "10m"));

export async function connectAccount(userId, { code, state }) {
  assertGithubConfigured();
  let owner;
  try {
    owner = verifyToken(state, "github-oauth").sub;
  } catch {
    throw new ApiError(400, "GitHub login expired, please try again");
  }
  if (owner !== userId) throw new ApiError(403, "This GitHub login was started by another account");

  const token = await exchangeGithubCode(code);
  const profile = await githubRequest(token, "/user");
  const data = {
    githubId: String(profile.id),
    username: profile.login,
    encryptedToken: encrypt(token, env.encryptionKey),
  };
  await db.githubAccount.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return { username: profile.login };
}

export async function disconnectAccount(userId) {
  await db.githubAccount.deleteMany({ where: { userId } });
}

export async function listGithubRepositories(userId, { page, perPage }) {
  const repos = await githubRequest(await getToken(userId), "/user/repos", { page, per_page: perPage, sort: "updated" });
  return repos.map((repo) => ({
    githubRepoId: String(repo.id),
    fullName: repo.full_name,
    description: repo.description,
    isPrivate: repo.private,
    defaultBranch: repo.default_branch,
  }));
}

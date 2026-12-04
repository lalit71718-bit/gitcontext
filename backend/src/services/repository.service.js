import { db } from "../config/db.js";
import { ApiError } from "../utils/apiError.js";
import { enqueueIndexing } from "../queues/indexing.queue.js";
import { deleteIndex, getGraph, explainArea, getStack as getStackFromIndex } from "./ai.service.js";
import { getToken, githubRequest, repoPath } from "./github.service.js";

// Every lookup includes userId, so users can only reach their own repositories
export async function getRepository(userId, id) {
  const repository = await db.repository.findFirst({ where: { id, userId } });
  if (!repository) throw new ApiError(404, "Repository not found");
  return repository;
}

export function listRepositories(userId) {
  return db.repository.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}

export async function importRepository(userId, fullName) {
  const repo = await githubRequest(await getToken(userId), repoPath(fullName));
  return db.repository.create({
    data: {
      userId,
      githubRepoId: String(repo.id),
      fullName: repo.full_name,
      description: repo.description,
      defaultBranch: repo.default_branch,
      isPrivate: repo.private,
    },
  });
}

export async function deleteRepository(userId, id) {
  const repository = await getRepository(userId, id);
  // Indexed code is removed first. If that fails, the repository is kept so it can be retried.
  if (repository.status !== "PENDING") await deleteIndex(id);
  await db.repository.delete({ where: { id } });
}

export async function startIndexing(userId, id) {
  const repository = await getRepository(userId, id);
  if (["QUEUED", "INDEXING"].includes(repository.status)) {
    throw new ApiError(409, "Indexing is already in progress");
  }
  return queueRepository(repository.id);
}

export async function queueRepository(id) {
  const repository = await db.repository.update({ where: { id }, data: { status: "QUEUED", lastError: null } });
  try {
    await enqueueIndexing(id);
  } catch (error) {
    await db.repository.update({ where: { id }, data: { status: "FAILED", lastError: "Job queue unavailable" } });
    throw error;
  }
  return repository;
}

export async function getAnalysis(userId, id) {
  await getRepository(userId, id); // only the owner may see the graph
  return getGraph(id);
}

export async function getStack(userId, id) {
  await getRepository(userId, id);
  return getStackFromIndex(id);
}

export async function explain(userId, id, { area, technology }) {
  await getRepository(userId, id);
  return explainArea(id, area, technology);
}

export async function listFiles(userId, id) {
  await getRepository(userId, id);
  return db.repositoryFile.findMany({
    where: { repositoryId: id },
    select: { path: true, size: true, sha: true },
    orderBy: { path: "asc" },
  });
}

// Finds the repository and the owner's token, then calls GitHub
async function fromGithub(userId, id, suffix, query) {
  const repository = await getRepository(userId, id);
  return githubRequest(await getToken(userId), `${repoPath(repository.fullName)}${suffix}`, query);
}

const decodeContent = (file) => {
  if (file.encoding !== "base64") throw new ApiError(400, "This path is not a readable file");
  return { path: file.path, size: file.size, content: Buffer.from(file.content, "base64").toString("utf8") };
};

export async function getFileContent(userId, id, path, ref) {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return decodeContent(await fromGithub(userId, id, `/contents/${encoded}`, ref && { ref }));
}

export async function getReadme(userId, id) {
  return decodeContent(await fromGithub(userId, id, "/readme"));
}

const toCommit = (item) => ({
  sha: item.sha,
  message: item.commit.message,
  author: item.commit.author?.name,
  date: item.commit.author?.date,
});

export async function getCommits(userId, id, { page, perPage }) {
  const commits = await fromGithub(userId, id, "/commits", { page, per_page: perPage });
  return commits.map(toCommit);
}

export async function getCommit(userId, id, sha) {
  const commit = await fromGithub(userId, id, `/commits/${sha}`);
  const files = (commit.files ?? []).map(({ filename, status, additions, deletions, patch }) => ({
    filename, status, additions, deletions, patch,
  }));
  return { ...toCommit(commit), files };
}

const toPull = (pull) => ({
  number: pull.number,
  title: pull.title,
  state: pull.state,
  author: pull.user?.login,
  body: pull.body,
  createdAt: pull.created_at,
  mergedAt: pull.merged_at,
});

export async function getPulls(userId, id, { page, perPage }) {
  const pulls = await fromGithub(userId, id, "/pulls", { state: "all", page, per_page: perPage });
  return pulls.map(toPull);
}

export async function getPull(userId, id, number) {
  return toPull(await fromGithub(userId, id, `/pulls/${number}`));
}

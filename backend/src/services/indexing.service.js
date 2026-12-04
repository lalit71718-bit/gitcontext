import { db } from "../config/db.js";
import { isIndexableFile } from "../utils/fileFilter.js";
import { deleteIndex, indexFiles } from "./ai.service.js";
import { fetchContents } from "./content.service.js";
import { getToken, githubRequest, repoPath } from "./github.service.js";

// Compares the new file list with the stored one
export function diffFiles(previous, current) {
  const old = new Map(previous.map((file) => [file.path, file.sha]));
  const added = current.filter((file) => !old.has(file.path)).length;
  const changed = current.filter((file) => old.has(file.path) && old.get(file.path) !== file.sha).length;
  const paths = new Set(current.map((file) => file.path));
  const removed = previous.filter((file) => !paths.has(file.path)).length;
  return { added, changed, removed };
}

// Inline jobs live in memory, so a restart loses them. Mark them failed so they can be started again.
export function failInterruptedIndexing() {
  return db.repository.updateMany({
    where: { status: { in: ["QUEUED", "INDEXING"] } },
    data: { status: "FAILED", lastError: "Interrupted by a server restart. Start indexing again." },
  });
}

// Reads the repository from GitHub, sends it to the AI service and records which files exist
export async function indexRepository(repositoryId) {
  const repository = await db.repository.findUnique({ where: { id: repositoryId } });
  if (!repository) return null; // deleted while the job was waiting

  await db.repository.update({ where: { id: repositoryId }, data: { status: "INDEXING" } });
  try {
    const token = await getToken(repository.userId);
    const base = repoPath(repository.fullName);
    const commit = await githubRequest(token, `${base}/commits/${encodeURIComponent(repository.defaultBranch)}`);
    const tree = await githubRequest(token, `${base}/git/trees/${commit.commit.tree.sha}`, { recursive: "1" });
    if (tree.truncated) throw new Error("Repository is too large to index in one request");

    const files = tree.tree
      .filter((item) => item.type === "blob" && isIndexableFile(item.path, item.size))
      .map(({ path, sha, size }) => ({ repositoryId, path, sha, size }));
    const previous = await db.repositoryFile.findMany({ where: { repositoryId } });
    const summary = diffFiles(previous, files);

    // The AI service replaces the whole index, so every file is sent each time
    const contents = await fetchContents(token, base, files);
    if (contents.length > 0) await indexFiles(repositoryId, contents);
    else await deleteIndex(repositoryId);

    // If the repository was deleted meanwhile, its code must not stay in the index
    if (!(await db.repository.findUnique({ where: { id: repositoryId } }))) {
      await deleteIndex(repositoryId);
      return null;
    }

    await db.$transaction([
      db.repositoryFile.deleteMany({ where: { repositoryId } }),
      db.repositoryFile.createMany({ data: files }),
      db.repository.update({
        where: { id: repositoryId },
        data: { status: "READY", lastCommitSha: commit.sha, lastIndexedAt: new Date(), lastError: null },
      }),
    ]);
    return summary;
  } catch (error) {
    await db.repository.updateMany({
      where: { id: repositoryId },
      data: { status: "FAILED", lastError: error.message.slice(0, 500) },
    });
    throw error;
  }
}

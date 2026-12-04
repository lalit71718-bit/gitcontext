import { db } from "../config/db.js";
import { queueRepository } from "./repository.service.js";

// A push to the default branch re-indexes every imported copy of that repository
export async function handlePush(payload) {
  if (!payload?.repository?.id) return { queued: 0 };
  if (payload.ref !== `refs/heads/${payload.repository.default_branch}`) return { queued: 0 };

  const repositories = await db.repository.findMany({ where: { githubRepoId: String(payload.repository.id) } });
  for (const repository of repositories) await queueRepository(repository.id);
  return { queued: repositories.length };
}

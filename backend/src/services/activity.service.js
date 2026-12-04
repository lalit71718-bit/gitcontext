// Recent commits and pull requests, for questions about the history of a repository
import { isIndexableFile } from "../utils/fileFilter.js";
import { getCommit, getCommits, getPulls } from "./repository.service.js";

const ASKS_ABOUT_HISTORY = /\b(commits?|committed|pull requests?|prs?|merged?|changes?|changed|history|recent(ly)?|latest|contributors?)\b/i;
const MAX_PATCH = 2000;
const MAX_TEXT = 15_000; // keeps the prompt small

export const wantsActivity = (question) => ASKS_ABOUT_HISTORY.test(question);

const day = (date) => date?.slice(0, 10) ?? "unknown date";
const firstLine = (text) => (text ?? "").split("\n")[0].slice(0, 200);

export function formatActivity(commits, latest, pulls) {
  const lines = ["Recent commits, newest first:"];
  for (const c of commits) lines.push(`- ${c.sha.slice(0, 7)} ${day(c.date)} ${c.author}: ${firstLine(c.message)}`);

  lines.push("", "Recent pull requests:");
  if (pulls.length === 0) lines.push("- none");
  for (const p of pulls) {
    lines.push(`- #${p.number} ${p.mergedAt ? "merged" : p.state} ${day(p.createdAt)} ${p.author}: ${firstLine(p.title)}`);
  }

  if (latest) {
    lines.push("", `Files changed in the latest commit ${latest.sha.slice(0, 7)}:`);
    for (const file of latest.files) {
      lines.push(`- ${file.filename} (${file.status}, +${file.additions} -${file.deletions})`);
      // Changes inside secret or generated files are never sent to the model
      if (file.patch && isIndexableFile(file.filename)) lines.push(file.patch.slice(0, MAX_PATCH));
    }
  }
  return lines.join("\n").slice(0, MAX_TEXT);
}

export async function getActivity(userId, repositoryId) {
  try {
    const page = { page: 1, perPage: 10 };
    const [commits, pulls] = await Promise.all([
      getCommits(userId, repositoryId, page),
      getPulls(userId, repositoryId, page),
    ]);
    const latest = commits.length > 0 ? await getCommit(userId, repositoryId, commits[0].sha) : null;
    return formatActivity(commits, latest, pulls);
  } catch (error) {
    // The question can still be answered from the code
    console.error("Could not load GitHub activity:", error.message);
    return "Recent GitHub activity could not be loaded.";
  }
}

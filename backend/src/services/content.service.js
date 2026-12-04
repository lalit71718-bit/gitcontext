import { githubRequest } from "./github.service.js";

const PARALLEL = 5; // gentle on GitHub's rate limits
const MAX_CHARS = 500_000;
export const MAX_FILES = 2000; // the AI service accepts this many in one request

// Returns the text of a file, or null when it is not readable text
export function decodeText(base64) {
  const buffer = Buffer.from(base64, "base64");
  if (buffer.includes(0)) return null;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return text.length <= MAX_CHARS ? text : null;
  } catch {
    return null;
  }
}

export async function fetchContents(token, base, files, request = githubRequest) {
  if (files.length > MAX_FILES) throw new Error(`Repository has more than ${MAX_FILES} indexable files`);

  const results = [];
  for (let start = 0; start < files.length; start += PARALLEL) {
    const batch = await Promise.all(
      files.slice(start, start + PARALLEL).map(async ({ path, sha }) => {
        const blob = await request(token, `${base}/git/blobs/${sha}`);
        return { path, content: decodeText(blob.content) };
      })
    );
    results.push(...batch.filter((file) => file.content !== null));
  }
  return results;
}

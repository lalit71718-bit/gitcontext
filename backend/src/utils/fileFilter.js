const IGNORED_FOLDERS = new Set(["node_modules", ".git", "dist", "build", "coverage", ".next", "__pycache__", ".venv", "vendor"]);
const SECRET_FILES = /(^\.env($|\.(?!example$))|\.(pem|key|p12|pfx)$|^id_(rsa|ed25519)$)/i;
const SUPPORTED = /\.(js|jsx|ts|tsx|mjs|cjs|py|java|go|rb|php|rs|c|h|cpp|cs|json|md|yml|yaml|sql|prisma|html|css)$/i;
const SPECIAL = /^(Dockerfile(\..+)?|requirements[\w.-]*\.txt|pom\.xml)$/i;
const MAX_BYTES = 500 * 1024;

// Decides which repository files are safe and useful to index
export function isIndexableFile(path, size = 0) {
  const parts = path.split("/");
  const name = parts.pop();
  if (parts.some((part) => IGNORED_FOLDERS.has(part))) return false;
  if (SECRET_FILES.test(name) || name === "package-lock.json") return false;
  return (SUPPORTED.test(name) || SPECIAL.test(name)) && size <= MAX_BYTES;
}

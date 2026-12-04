"""Step 1: read the useful files of a repository and skip secrets."""
import os
import re
from pathlib import Path

IGNORED_FOLDERS = {"node_modules", ".git", "dist", "build", "coverage", ".next", "__pycache__", ".venv", "venv", "vendor"}
SECRET_FILE = re.compile(r"(^\.env($|\.(?!example$))|\.(pem|key|p12|pfx)$|^id_(rsa|ed25519)$)", re.IGNORECASE)
SUPPORTED = re.compile(r"\.(js|jsx|ts|tsx|mjs|cjs|py|java|go|rb|php|rs|c|h|cpp|cs|json|md|yml|yaml|sql|prisma|html|css)$", re.IGNORECASE)
SPECIAL = re.compile(r"^(Dockerfile(\..+)?|requirements[\w.-]*\.txt|pom\.xml)$", re.IGNORECASE)
MAX_BYTES = 500 * 1024
MAX_FILES = 2000


def is_indexable(path: str, size: int = 0) -> bool:
    *folders, name = path.replace("\\", "/").split("/")
    if any(folder in IGNORED_FOLDERS for folder in folders):
        return False
    if SECRET_FILE.search(name) or name == "package-lock.json":
        return False
    return bool(SUPPORTED.search(name) or SPECIAL.search(name)) and size <= MAX_BYTES


def resolve_folder(folder: str, root: str) -> Path:
    """Only folders inside REPOS_ROOT may be read."""
    if not root:
        raise PermissionError("Folder indexing is off. Set REPOS_ROOT to allow it.")
    base = Path(root).resolve()
    target = (base / folder).resolve()
    if not target.is_relative_to(base):
        raise PermissionError("Folder is outside REPOS_ROOT")
    if not target.is_dir():
        raise FileNotFoundError("Folder not found")
    return target


def load_repository(folder: Path) -> list[tuple[str, str]]:
    """Returns (relative path, text) pairs."""
    files = []
    for current, folders, names in os.walk(folder):
        folders[:] = sorted(f for f in folders if f not in IGNORED_FOLDERS)
        for name in sorted(names):
            full = Path(current) / name
            relative = full.relative_to(folder).as_posix()
            # Links could point outside the folder, so they are skipped
            if full.is_symlink() or not is_indexable(relative, full.stat().st_size):
                continue
            try:
                files.append((relative, full.read_text(encoding="utf-8-sig")))
            except UnicodeDecodeError:
                continue
            if len(files) > MAX_FILES:
                raise ValueError(f"Repository has more than {MAX_FILES} files")
    return files

"""Settings, read from ai-service/.env and the environment."""
import os
from dataclasses import dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def load_env_file(path: Path) -> None:
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            name, value = line.split("=", 1)
            if value.strip():
                os.environ.setdefault(name.strip(), value.strip())


load_env_file(BASE_DIR / ".env")


@dataclass(frozen=True)
class Settings:
    service_key: str = os.getenv("AI_SERVICE_KEY", "")
    repos_root: str = os.getenv("REPOS_ROOT", "")
    qdrant_url: str = os.getenv("QDRANT_URL", "")
    qdrant_api_key: str = os.getenv("QDRANT_API_KEY", "")
    qdrant_path: str = os.getenv("QDRANT_PATH", str(BASE_DIR / "data" / "qdrant"))
    embedding_model: str = os.getenv("EMBEDDING_MODEL", "BAAI/bge-small-en-v1.5")
    # Smaller batches use less memory while indexing, but are a little slower
    embedding_batch_size: int = int(os.getenv("EMBEDDING_BATCH_SIZE", "32"))
    # 0 lets the library use every processor it sees. Shared free servers need 1.
    embedding_threads: int = int(os.getenv("EMBEDDING_THREADS", "0"))
    llm_provider: str = os.getenv("LLM_PROVIDER", "gemini").lower()
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    claude_model: str = os.getenv("CLAUDE_MODEL", "claude-opus-5-5")


settings = Settings()

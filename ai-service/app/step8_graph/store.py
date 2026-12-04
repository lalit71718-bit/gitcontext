"""Saves one graph file per repository."""
import json
from pathlib import Path

from app.config import BASE_DIR

GRAPH_DIR = BASE_DIR / "data" / "graphs"


def _path(repo_id: str, folder: Path | None = None) -> Path:
    # repo_id is validated by the API, so it cannot contain path separators
    return (folder or GRAPH_DIR) / f"{repo_id}.json"


def save_graph(repo_id: str, graph: dict) -> None:
    target = _path(repo_id)
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_suffix(".tmp")
    temporary.write_text(json.dumps(graph), encoding="utf-8")
    temporary.replace(target)  # readers never see a half-written file


def load_graph(repo_id: str) -> dict | None:
    target = _path(repo_id)
    return json.loads(target.read_text(encoding="utf-8")) if target.is_file() else None


def delete_graph(repo_id: str) -> None:
    _path(repo_id).unlink(missing_ok=True)

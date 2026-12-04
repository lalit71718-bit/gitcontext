"""Step 5a: store chunks and their vectors in Qdrant."""
import uuid
from dataclasses import asdict
from functools import lru_cache
from threading import Lock

from qdrant_client import QdrantClient, models

from app.config import settings
from app.step3_chunking.code_chunker import Chunk

COLLECTION = "code_chunks"
lock = Lock()  # local Qdrant is not safe for simultaneous writes


@lru_cache(maxsize=1)
def _client() -> QdrantClient:
    if settings.qdrant_url:
        return QdrantClient(url=settings.qdrant_url, api_key=settings.qdrant_api_key or None, timeout=60)
    return QdrantClient(path=settings.qdrant_path)  # local files, no Docker needed


def close() -> None:
    """Releases the local database. Scripts call this before they exit."""
    if _client.cache_info().currsize:
        _client().close()
        _client.cache_clear()


def _repo_filter(repo_id: str) -> models.Filter:
    return models.Filter(must=[models.FieldCondition(key="repo_id", match=models.MatchValue(value=repo_id))])


def _index_repo_id(client: QdrantClient) -> None:
    # Qdrant Cloud needs an index on fields that searches filter by. Creating it again is harmless.
    client.create_payload_index(COLLECTION, "repo_id", field_schema=models.PayloadSchemaType.KEYWORD)


@lru_cache(maxsize=1)
def _repair_index() -> None:
    """Adds the index to a collection that was left without it. Runs once after a start."""
    _index_repo_id(_client())


def _exists() -> bool:
    if not _client().collection_exists(COLLECTION):
        return False
    if settings.qdrant_url:
        _repair_index()
    return True


def delete_repository(repo_id: str) -> None:
    with lock:
        if _exists():
            _client().delete(COLLECTION, points_selector=models.FilterSelector(filter=_repo_filter(repo_id)))


def stored_vectors(repo_id: str) -> dict[tuple[str, str, str], list[float]]:
    """Vectors already saved for a repository, so unchanged pieces are not calculated again."""
    found, offset = {}, None
    with lock:
        if not _exists():
            return found
        while True:
            points, offset = _client().scroll(
                COLLECTION, scroll_filter=_repo_filter(repo_id), limit=256, offset=offset,
                with_payload=True, with_vectors=True,
            )
            for point in points:
                payload = point.payload
                # A vector from another embedding model cannot be mixed with new ones
                if payload.get("model") == settings.embedding_model:
                    found[(payload["path"], payload["symbol"], payload["text"])] = point.vector
            if offset is None:
                return found


def replace_repository(repo_id: str, chunks: list[Chunk], vectors: list[list[float]]) -> None:
    with lock:
        client = _client()
        if not _exists():
            client.create_collection(
                COLLECTION, vectors_config=models.VectorParams(size=len(vectors[0]), distance=models.Distance.COSINE)
            )
            if settings.qdrant_url:
                _index_repo_id(client)
        client.delete(COLLECTION, points_selector=models.FilterSelector(filter=_repo_filter(repo_id)))
        points = [
            models.PointStruct(id=str(uuid.uuid4()), vector=vector, payload={"repo_id": repo_id, "model": settings.embedding_model, **asdict(chunk)})
            for chunk, vector in zip(chunks, vectors, strict=True)
        ]
        for start in range(0, len(points), 256):
            client.upsert(COLLECTION, points=points[start:start + 256])


def list_paths(repo_id: str) -> list[str]:
    """The names of all indexed files in a repository."""
    paths, offset = set(), None
    with lock:
        while True:
            points, offset = _client().scroll(
                COLLECTION, scroll_filter=_repo_filter(repo_id), limit=1000, offset=offset, with_payload=["path"]
            )
            paths.update(point.payload["path"] for point in points)
            if offset is None:
                return sorted(paths)


def list_chunks(repo_id: str) -> list[dict]:
    """Every stored piece of a repository."""
    chunks, offset = [], None
    with lock:
        if not _exists():
            return []
        while True:
            points, offset = _client().scroll(
                COLLECTION, scroll_filter=_repo_filter(repo_id), limit=500, offset=offset, with_payload=True
            )
            chunks.extend(point.payload for point in points)
            if offset is None:
                return chunks


def search(repo_id: str, vector: list[float], limit: int) -> list[dict]:
    with lock:
        if not _exists():
            return []
        result = _client().query_points(
            COLLECTION, query=vector, query_filter=_repo_filter(repo_id), limit=limit, with_payload=True
        )
    return [{**point.payload, "score": point.score} for point in result.points]

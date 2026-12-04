"""Step 4: turn text into vectors with a free model that runs on this computer."""
from functools import lru_cache

from fastembed import TextEmbedding

from app.config import BASE_DIR, settings


@lru_cache(maxsize=1)
def _model() -> TextEmbedding:
    # The model is downloaded the first time it is used
    return TextEmbedding(
        model_name=settings.embedding_model,
        cache_dir=str(BASE_DIR / "data" / "models"),
        threads=settings.embedding_threads or None,
    )


def embed_documents(texts: list[str]) -> list[list[float]]:
    return [vector.tolist() for vector in _model().passage_embed(texts, batch_size=settings.embedding_batch_size)]


def embed_question(question: str) -> list[float]:
    return next(iter(_model().query_embed(question))).tolist()

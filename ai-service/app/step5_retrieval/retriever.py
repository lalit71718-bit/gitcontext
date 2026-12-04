"""Step 5b: index a repository and find the chunks that match a question."""
import logging

from app.step3_chunking.code_chunker import Chunk, chunk_file
from app.step4_embeddings.embedder import embed_documents, embed_question
from app.step5_retrieval import vector_store
from app.step5_retrieval.rebuild import source_files
from app.step8_graph import store as graph_store
from app.step8_graph.builder import build_graph

PROGRESS_STEP = 50  # a log line is written after this many pieces


def analyze_files(repo_id: str, files: list[tuple[str, str]]) -> None:
    """Builds the code graph. Search still works if this fails."""
    try:
        graph_store.save_graph(repo_id, build_graph(files))
    except Exception:
        graph_store.delete_graph(repo_id)  # an old graph would describe old code
        logging.getLogger("uvicorn.error").exception("Code analysis failed for %s", repo_id)


def code_graph(repo_id: str) -> dict | None:
    """The saved graph. Free hosting erases the disk on restart, so it is rebuilt from the stored pieces."""
    graph = graph_store.load_graph(repo_id)
    if graph is None and (files := source_files(vector_store.list_chunks(repo_id))):
        analyze_files(repo_id, list(files.items()))
        graph = graph_store.load_graph(repo_id)
    return graph


def embed_chunks(repo_id: str, chunks: list[Chunk]) -> list[list[float]]:
    """Calculating vectors is the slow part, so only new or changed pieces are calculated."""
    saved = vector_store.stored_vectors(repo_id)
    keys = [(c.path, c.symbol, c.text) for c in chunks]
    missing = [i for i, key in enumerate(keys) if key not in saved]
    log = logging.getLogger("uvicorn.error")
    log.info("Indexing %s: %d pieces to calculate, %d reused", repo_id, len(missing), len(chunks) - len(missing))
    # The file name and symbol are embedded too, so questions can match them
    texts = [f"{chunks[i].path} {chunks[i].symbol}\n{chunks[i].text}" for i in missing]
    for start in range(0, len(texts), PROGRESS_STEP):
        for i, vector in zip(missing[start:start + PROGRESS_STEP], embed_documents(texts[start:start + PROGRESS_STEP])):
            saved[keys[i]] = vector
        log.info("Indexing %s: %d of %d calculated", repo_id, min(start + PROGRESS_STEP, len(texts)), len(texts))
    return [saved[key] for key in keys]


def index_files(repo_id: str, files: list[tuple[str, str]]) -> dict:
    chunks = [chunk for path, text in files for chunk in chunk_file(path, text)]
    if not chunks:
        vector_store.delete_repository(repo_id)
        graph_store.delete_graph(repo_id)
        return {"files": len(files), "chunks": 0}
    vectors = embed_chunks(repo_id, chunks)
    vector_store.replace_repository(repo_id, chunks, vectors)
    analyze_files(repo_id, files)
    return {"files": len(files), "chunks": len(chunks)}


def retrieve(repo_id: str, question: str, limit: int) -> list[dict]:
    return vector_store.search(repo_id, embed_question(question), limit)

"""Step 5b: index a repository and find the chunks that match a question."""
from app.step3_chunking.code_chunker import chunk_file
from app.step4_embeddings.embedder import embed_documents, embed_question
from app.step5_retrieval import vector_store


def index_files(repo_id: str, files: list[tuple[str, str]]) -> dict:
    chunks = [chunk for path, text in files for chunk in chunk_file(path, text)]
    if not chunks:
        vector_store.delete_repository(repo_id)
        return {"files": len(files), "chunks": 0}
    # The file name and symbol are embedded too, so questions can match them
    vectors = embed_documents([f"{c.path} {c.symbol}\n{c.text}" for c in chunks])
    vector_store.replace_repository(repo_id, chunks, vectors)
    return {"files": len(files), "chunks": len(chunks)}


def retrieve(repo_id: str, question: str, limit: int) -> list[dict]:
    return vector_store.search(repo_id, embed_question(question), limit)

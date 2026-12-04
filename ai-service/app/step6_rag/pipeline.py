"""Step 6c: question -> retrieve -> prompt -> answer with citations."""
from app.step5_retrieval.retriever import retrieve
from app.step5_retrieval.vector_store import list_paths
from app.step6_rag.llm import generate
from app.step6_rag.prompt import SYSTEM_PROMPT, build_prompt, citations


def search_text(question: str, history: list[dict]) -> str:
    """A follow-up such as "explain it more" needs the previous question to find the right code."""
    earlier = [message["content"] for message in history if message["role"] == "USER"]
    return f"{earlier[-1]}\n{question}" if earlier else question


def answer_question(
    repo_id: str, question: str, limit: int, history: list[dict] | None = None, activity: str = ""
) -> dict:
    history = history or []
    chunks = retrieve(repo_id, search_text(question, history), limit)
    if not chunks:
        return {"answer": "Nothing is indexed for this repository yet.", "sources": []}
    return {"answer": generate(SYSTEM_PROMPT, build_prompt(question, chunks, list_paths(repo_id), history, activity)), "sources": citations(chunks)}

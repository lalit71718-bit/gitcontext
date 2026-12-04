"""Step 6c: question -> retrieve -> prompt -> answer with citations."""
from app.step5_retrieval.retriever import retrieve
from app.step6_rag.llm import generate
from app.step6_rag.prompt import SYSTEM_PROMPT, build_prompt, citations


def answer_question(repo_id: str, question: str, limit: int) -> dict:
    chunks = retrieve(repo_id, question, limit)
    if not chunks:
        return {"answer": "Nothing is indexed for this repository yet.", "sources": []}
    return {"answer": generate(SYSTEM_PROMPT, build_prompt(question, chunks)), "sources": citations(chunks)}

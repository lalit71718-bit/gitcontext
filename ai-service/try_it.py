"""Try the whole RAG pipeline on the practice folder. No Redis, GitHub or web server needed.

    python try_it.py "Is there a bug in the cart total?"
"""
import sys

from app.config import settings
from app.step1_ingestion.repo_loader import load_repository, resolve_folder
from app.step5_retrieval import vector_store
from app.step5_retrieval.retriever import index_files, retrieve
from app.step6_rag.llm import LLMError
from app.step6_rag.pipeline import answer_question

REPO_ID = "shop-demo"


def show_sources(sources):
    for number, source in enumerate(sources, start=1):
        print(f"  [{number}] {source['path']} lines {source['start_line']}-{source['end_line']}")


def main():
    question = " ".join(sys.argv[1:]) or "Is there a bug in how the cart total is calculated?"
    folder = resolve_folder(REPO_ID, settings.repos_root)
    result = index_files(REPO_ID, load_repository(folder))
    print(f"Indexed {result['files']} files as {result['chunks']} chunks.")
    print(f"Question: {question}\n")
    try:
        reply = answer_question(REPO_ID, question, 5)
    except LLMError as error:
        print(f"No answer: {error}")
        print("\nSearch still works. These parts of the code would be sent to the model:")
        show_sources(retrieve(REPO_ID, question, 5))
        return 1
    print(reply["answer"])
    print("\nSources:")
    show_sources(reply["sources"])
    return 0


if __name__ == "__main__":
    try:
        code = main()
    finally:
        vector_store.close()
    sys.exit(code)

"""Step 7: the HTTP endpoints."""
import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Path

from app.config import settings
from app.schemas import REPO_ID, ExplainRequest, IndexFilesRequest, IndexFolderRequest, QuestionRequest, ReviewRequest
from app.step1_ingestion.repo_loader import is_indexable, load_repository, resolve_folder
from app.step5_retrieval import vector_store
from app.step5_retrieval.rebuild import source_files
from app.step5_retrieval.retriever import code_graph, index_files, retrieve
from app.step6_rag.explain import explain
from app.step6_rag.llm import LLMError
from app.step6_rag.pipeline import answer_question
from app.step6_rag.review import review_repository
from app.step8_graph import store as graph_store
from app.step8_graph.stack import detect


def require_service_key(x_service_key: str = Header(default="")) -> None:
    """Only callers that know AI_SERVICE_KEY, such as our backend, may use the service."""
    if not settings.service_key:
        raise HTTPException(503, "AI_SERVICE_KEY is not set")
    if not secrets.compare_digest(x_service_key.encode(), settings.service_key.encode()):
        raise HTTPException(401, "Invalid service key")


router = APIRouter(dependencies=[Depends(require_service_key)])


@router.post("/index/folder")
def index_folder(body: IndexFolderRequest):
    try:
        folder = resolve_folder(body.folder, settings.repos_root)
        return index_files(body.repo_id, load_repository(folder))
    except PermissionError as error:
        raise HTTPException(403, str(error)) from error
    except FileNotFoundError as error:
        raise HTTPException(404, str(error)) from error
    except ValueError as error:
        raise HTTPException(400, str(error)) from error


@router.post("/index/files")
def index_uploaded_files(body: IndexFilesRequest):
    files = [(f.path, f.content) for f in body.files if is_indexable(f.path, len(f.content.encode()))]
    return index_files(body.repo_id, files)


@router.post("/search")
def search(body: QuestionRequest):
    return {"results": retrieve(body.repo_id, body.question, body.limit)}


@router.post("/ask")
def ask(body: QuestionRequest):
    try:
        history = [message.model_dump() for message in body.history]
        return answer_question(body.repo_id, body.question, body.limit, history, body.activity)
    except LLMError as error:
        raise HTTPException(error.status, str(error)) from error


@router.post("/review")
def review(body: ReviewRequest):
    try:
        return review_repository(body.repo_id)
    except LLMError as error:
        raise HTTPException(error.status, str(error)) from error


@router.get("/repositories/{repo_id}/graph")
def repository_graph(repo_id: str = Path(pattern=REPO_ID)):
    graph = code_graph(repo_id)
    return {"built": True, **graph} if graph else {"built": False}


@router.get("/repositories/{repo_id}/stack")
def tech_stack(repo_id: str = Path(pattern=REPO_ID)):
    return detect(source_files(vector_store.list_chunks(repo_id)))


@router.post("/explain")
def explain_area(body: ExplainRequest):
    try:
        result = explain(body.repo_id, body.area, body.technology)
    except LLMError as error:
        raise HTTPException(error.status, str(error)) from error
    if result is None:
        raise HTTPException(404, "That technology was not found in this repository")
    return result


@router.delete("/repositories/{repo_id}", status_code=204)
def remove_repository(repo_id: str = Path(pattern=REPO_ID)):
    vector_store.delete_repository(repo_id)
    graph_store.delete_graph(repo_id)

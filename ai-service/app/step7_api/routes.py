"""Step 7: the HTTP endpoints."""
import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Path

from app.config import settings
from app.schemas import REPO_ID, IndexFilesRequest, IndexFolderRequest, QuestionRequest
from app.step1_ingestion.repo_loader import is_indexable, load_repository, resolve_folder
from app.step5_retrieval import vector_store
from app.step5_retrieval.retriever import index_files, retrieve
from app.step6_rag.llm import LLMError
from app.step6_rag.pipeline import answer_question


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
        return answer_question(body.repo_id, body.question, body.limit)
    except LLMError as error:
        raise HTTPException(error.status, str(error)) from error


@router.delete("/repositories/{repo_id}", status_code=204)
def remove_repository(repo_id: str = Path(pattern=REPO_ID)):
    vector_store.delete_repository(repo_id)

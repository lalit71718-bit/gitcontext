"""Entry point of the AI service."""
import logging

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from qdrant_client.http.exceptions import ResponseHandlingException, UnexpectedResponse

from app.step7_api.routes import router

app = FastAPI(title="GitContext AI Service")


@app.exception_handler(UnexpectedResponse)
@app.exception_handler(ResponseHandlingException)
def qdrant_failed(request: Request, error: Exception):
    """Without this, the backend only sees an unreadable plain-text 500."""
    logging.getLogger("uvicorn.error").error("Qdrant request failed: %s", error)
    return JSONResponse({"detail": describe_qdrant_error(error)}, status_code=503)


def describe_qdrant_error(error: Exception) -> str:
    """Says what went wrong, so it can be fixed without reading the server logs."""
    status = getattr(error, "status_code", None)
    if status in (401, 403):
        return "The vector database rejected the request. Check QDRANT_API_KEY."
    if status == 404:
        return "Nothing was found at QDRANT_URL (404). Check the address and that the Qdrant cluster is running."
    if status:
        reason = (getattr(error, "content", b"") or b"").decode("utf-8", errors="replace").strip()[:200]
        return f"The vector database returned an error ({status}). {reason}".strip()
    cause = type(getattr(error, "source", error)).__name__
    return f"Could not connect to the vector database ({cause}). Check QDRANT_URL and that the cluster is running."


@app.get("/health")
async def health():  # answered even while every worker thread is busy indexing
    return {"success": True, "message": "AI service is running"}


app.include_router(router)

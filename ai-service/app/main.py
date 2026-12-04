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
    if getattr(error, "status_code", None) in (401, 403):
        message = "The vector database rejected the request. Check QDRANT_API_KEY."
    else:
        message = "The vector database request failed. Check QDRANT_URL."
    return JSONResponse({"detail": message}, status_code=503)


@app.get("/health")
async def health():  # answered even while every worker thread is busy indexing
    return {"success": True, "message": "AI service is running"}


app.include_router(router)

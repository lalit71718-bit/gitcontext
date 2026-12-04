"""Entry point of the AI service."""
from fastapi import FastAPI

from app.step7_api.routes import router

app = FastAPI(title="GitContext AI Service")


@app.get("/health")
def health():
    return {"success": True, "message": "AI service is running"}


app.include_router(router)

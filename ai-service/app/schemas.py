"""Shapes of the requests the API accepts."""
from pydantic import BaseModel, Field

REPO_ID = r"^[A-Za-z0-9._-]{1,100}$"


class SourceFile(BaseModel):
    path: str = Field(min_length=1, max_length=1000)
    content: str = Field(max_length=500_000)


class IndexFolderRequest(BaseModel):
    repo_id: str = Field(pattern=REPO_ID)
    folder: str = Field(min_length=1, max_length=1000)


class IndexFilesRequest(BaseModel):
    repo_id: str = Field(pattern=REPO_ID)
    files: list[SourceFile] = Field(min_length=1, max_length=2000)


class QuestionRequest(BaseModel):
    repo_id: str = Field(pattern=REPO_ID)
    question: str = Field(min_length=1, max_length=4000)
    limit: int = Field(default=8, ge=1, le=20)

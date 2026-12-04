# GitContext AI Service

## Order of the pipeline

| Step | Folder | File | Job |
|---|---|---|---|
| 1 | `step1_ingestion` | `repo_loader.py` | Read files, skip secrets |
| 2 | `step2_parsing` | `code_parser.py` | Find functions, classes, headings |
| 3 | `step3_chunking` | `code_chunker.py` | Cut into pieces with line numbers |
| 4 | `step4_embeddings` | `embedder.py` | Text to vectors (local model) |
| 5 | `step5_retrieval` | `vector_store.py`, `retriever.py` | Store and search in Qdrant |
| 6 | `step6_rag` | `prompt.py`, `llm.py`, `pipeline.py` | Ask the model and cite sources |
| 7 | `step7_api` | `routes.py` | HTTP endpoints |
| 8 | `step8_graph` | `javascript.py`, `builder.py`, `store.py` | Find functions, imports and calls (JavaScript and TypeScript) |

Shared files: `app/main.py`, `app/config.py`, `app/schemas.py`.

## Setup (PowerShell, from this folder)

    py -3.12 -m venv .venv
    .\.venv\Scripts\python -m pip install -r requirements.txt
    .\.venv\Scripts\python -m pytest
    .\.venv\Scripts\python -m uvicorn app.main:app --port 8001

Interactive API page: http://localhost:8001/docs

Every endpoint except `/health` needs the header `X-Service-Key` with the value of `AI_SERVICE_KEY`.

| Endpoint | Job |
|---|---|
| `POST /index/folder` | Index a folder inside `REPOS_ROOT` |
| `POST /index/files` | Index files sent in the request |
| `POST /search` | Find matching code (free) |
| `POST /ask` | Answer with Gemini or Claude (needs that provider's key) |
| `POST /review` | Review the indexed code for bugs, in up to 6 model calls |
| `GET /repositories/{repo_id}/graph` | The code graph built while indexing (no model calls) |
| `DELETE /repositories/{repo_id}` | Remove indexed data |

## Not built yet

Tree-sitter parsing, reranking and hybrid search come later.

## Choosing the model

`LLM_PROVIDER=gemini` (default) uses `GEMINI_API_KEY`. `LLM_PROVIDER=claude` uses `ANTHROPIC_API_KEY`.
On Gemini's free tier, Google may use the content you send to improve its products.

# GitContext

An AI developer copilot that answers questions about a code repository and cites the files and lines it used.
It uses RAG (Retrieval-Augmented Generation): find the relevant code first, then let a language model explain it.

Live app: https://gitcontext-livid.vercel.app (free hosting, so the first request after a pause can take a minute).

This is a learning project.

## Features

- Login with GitHub or Google
- Connect GitHub and index a repository
- Ask questions about the code and get answers with sources
- Review the indexed code for bugs (AI suggestions that you should check)
- **Code Analysis:** files, functions, imports and calls found by reading the code
- **Code Map:** an interactive diagram with drill-down, linked to the source in both directions
- **Tech stack by area:** frontend, backend, database, AI, DevOps and testing, with optional AI explanations
- Chat-style layout with selectable background colours
- Ask about bugs and get a suggested fix (not applied or tested automatically)
- Common secret files, such as `.env` and private keys, are left out of the index

## Code Map

An interactive picture of a repository. The boxes and lines come from reading the code with a parser
(tree-sitter), not from AI. It currently reads JavaScript, JSX and TypeScript.

![Code Map showing the folders and files of a project, with lines for imports and calls](docs/images/code-map.png)

- Boxes are folders, files, classes and functions. Lines show imports and calls.
- Double-click a box to look inside it, and use the path at the top to go back.
- A line is drawn only when the code shows the connection, so some calls are missing.

![A selected function in the map with its source code highlighted on the right](docs/images/code-map-source.png)

- Click a box to see its source code, with the function highlighted.
- It works in both directions: click a line of code to jump to its box.
- Search finds a file or function by name.

## Tech stack by area

![The Frontend area selected, with its technologies, files and an AI explanation](docs/images/tech-stack-areas.png)

- Buttons for **Frontend, Backend, Database, AI & Data, DevOps and Testing**. Areas with nothing found are greyed out.
- Technologies are detected from files such as `package.json` and from imports, with the files that use them.
- The map highlights the files of the chosen area.
- **Explain** asks the AI for a short description of how a technology is used and why it matters. Check it, as AI can be wrong.

The screenshots show GitContext reading its own frontend code, using a demo login.

## How it works

    React frontend -> Express backend -> FastAPI AI service -> Gemini or Claude
                            |                    |
                       PostgreSQL         Qdrant (vectors)

    Read files -> parse -> chunk -> embed -> search -> prompt -> answer with citations

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React, Vite, React Router |
| Backend | Node.js, Express, Prisma, PostgreSQL, BullMQ and Redis (optional) |
| AI service | Python, FastAPI, fastembed, Qdrant, Gemini or Claude |

## Folders

| Folder | Contents |
|---|---|
| [`frontend`](frontend) | Web app. Start with the [learning guide](frontend/GUIDE.md) |
| [`backend`](backend) | API, login, GitHub and database. [Details](backend/README.md) |
| [`ai-service`](ai-service) | The RAG pipeline, one folder per step. [Details](ai-service/README.md) |
| [`infrastructure`](infrastructure) | Docker file for local PostgreSQL and Redis |

## Run it locally

You need Node.js 22 or newer and Python 3.12. Copy each `.env.example` to `.env` and fill it in.
`AI_SERVICE_KEY` must be the same in `backend/.env` and `ai-service/.env`.

**Backend** (set `INDEXING_MODE=inline` to run without Redis)

    cd backend
    npm install
    npm run db:local          # local database without Docker, keep this window open

    # in a second window, inside backend
    npx prisma generate
    npx prisma migrate deploy
    npm run dev

**AI service** (PowerShell)

    cd ai-service
    py -3.12 -m venv .venv
    .\.venv\Scripts\python -m pip install -r requirements.txt
    .\.venv\Scripts\python -m uvicorn app.main:app --port 8001

**Frontend**

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173.

## Try only the AI part

No database, Redis or GitHub login needed. In `ai-service/.env`, add a `GEMINI_API_KEY`
and set `REPOS_ROOT` to the full path of `ai-service/practice-repos`. Then, inside `ai-service`:

    .\.venv\Scripts\python try_it.py "Is there a bug in how the cart total is calculated?"

The files in `practice-repos` contain bugs **on purpose**. Do not reuse that code.

## Tests

    cd backend; npm test
    cd ai-service; .\.venv\Scripts\python -m pytest
    cd frontend; npm test

## Deployment

See [DEPLOY.md](DEPLOY.md) for Vercel, Render and Qdrant Cloud.

## Privacy note

Code snippets related to your question are sent to the language model provider.
On Gemini's free tier, Google may use that content to improve its products.

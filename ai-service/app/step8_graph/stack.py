"""Finds which technologies a repository uses, grouped by area.

Nothing here is guessed by a model. A technology is listed only when a manifest declares it,
a file imports it, or a file that belongs to it exists.
"""
import json
import posixpath
import re
from dataclasses import dataclass

AREAS = {
    "frontend": "Frontend",
    "backend": "Backend",
    "database": "Database",
    "ai": "AI & Data",
    "devops": "DevOps",
    "testing": "Testing",
}
JS_FILE = re.compile(r"\.(js|jsx|ts|tsx|mjs|cjs)$", re.IGNORECASE)
JS_IMPORT = re.compile(r"""(?:\bfrom\s*|\brequire\(\s*|\bimport\s*\(?\s*)["']([^"'./\s][^"'\s]*)["']""")
PY_IMPORT = re.compile(r"^\s*(?:from\s+([A-Za-z_]\w*)[\w.]*\s+import\b|import\s+([A-Za-z_]\w*))", re.MULTILINE)
REQUIREMENT = re.compile(r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)")
MAX_FILES_LISTED = 100


@dataclass(frozen=True)
class Technology:
    name: str
    area: str
    what: str
    packages: tuple[str, ...] = ()
    paths: str = ""  # a file with a matching path belongs to this technology
    content: str = ""  # or a code file containing this text


def _t(name, area, what, packages="", paths="", content=""):
    return Technology(name, area, what, tuple(packages.split()), paths, content)


CATALOG = [
    _t("React", "frontend", "Builds the screens from reusable components.", "react react-dom"),
    _t("Next.js", "frontend", "React framework with pages and server rendering.", "next"),
    _t("Vue", "frontend", "Framework for building screens from components.", "vue"),
    _t("Angular", "frontend", "Framework for large web applications.", "@angular/core"),
    _t("Svelte", "frontend", "Compiles components into small JavaScript.", "svelte"),
    _t("React Router", "frontend", "Shows a different page for each web address.", "react-router react-router-dom"),
    _t("Redux", "frontend", "Keeps shared screen data in one store.", "redux @reduxjs/toolkit react-redux"),
    _t("Zustand", "frontend", "Small store for shared screen data.", "zustand"),
    _t("Three.js", "frontend", "Draws 3D graphics in the browser.", "three"),
    _t("React Three Fiber", "frontend", "Writes Three.js scenes as React components.", "@react-three/fiber"),
    _t("Drei", "frontend", "Ready-made helpers for React Three Fiber.", "@react-three/drei"),
    _t("Framer Motion", "frontend", "Animations for React components.", "framer-motion motion"),
    _t("GSAP", "frontend", "Timeline based animations.", "gsap @gsap/react"),
    _t("Tailwind CSS", "frontend", "Styling with small utility classes.", "tailwindcss @tailwindcss/vite @tailwindcss/postcss", r"(^|/)tailwind\.config\."),
    _t("Lenis", "frontend", "Smooth scrolling.", "lenis @studio-freight/lenis"),
    _t("Icons", "frontend", "Ready-made icons.", "lucide-react react-icons @heroicons/react"),
    _t("Web fonts", "frontend", "Fonts shipped with the app.", "@fontsource*"),
    _t("Bootstrap", "frontend", "Ready-made styles and layout grid.", "bootstrap react-bootstrap"),
    _t("Material UI", "frontend", "Ready-made React components.", "@mui/material"),
    _t("Axios", "frontend", "Sends requests to servers.", "axios"),
    _t("React Markdown", "frontend", "Shows Markdown text as formatted content.", "react-markdown remark-gfm"),
    _t("React Flow", "frontend", "Interactive diagrams with boxes and lines.", "@xyflow/react reactflow"),
    _t("HTML pages", "frontend", "The page structure the browser loads.", paths=r"\.html$"),
    _t("CSS styles", "frontend", "Colours, spacing and layout.", paths=r"\.(css|scss)$"),

    _t("Express", "backend", "Web server that handles API routes in Node.js.", "express"),
    _t("NestJS", "backend", "Structured server framework for Node.js.", "@nestjs/core"),
    _t("Fastify", "backend", "Fast web server for Node.js.", "fastify"),
    _t("Koa", "backend", "Small web server for Node.js.", "koa"),
    _t("FastAPI", "backend", "Python web API framework with input checking.", "fastapi"),
    _t("Flask", "backend", "Small Python web framework.", "flask"),
    _t("Django", "backend", "Full Python web framework.", "django"),
    _t("Uvicorn", "backend", "Server that runs Python web apps.", "uvicorn"),
    _t("Spring Boot", "backend", "Java framework for web services.", "spring-boot"),
    _t("Socket.IO", "backend", "Live two-way messages.", "socket.io socket.io-client"),
    _t("JSON Web Tokens", "backend", "Signed tokens that prove who is logged in.", "jsonwebtoken jose pyjwt jwt"),
    _t("Password hashing", "backend", "Stores passwords safely.", "bcrypt bcryptjs argon2 passlib"),
    _t("Passport", "backend", "Login strategies for Node.js.", "passport"),
    _t("CORS", "backend", "Controls which websites may call the API.", "cors"),
    _t("Helmet", "backend", "Adds security headers.", "helmet"),
    _t("Rate limiting", "backend", "Stops too many requests from one caller.", "express-rate-limit slowapi"),
    _t("Zod", "backend", "Checks that input has the expected shape.", "zod"),
    _t("Pydantic", "backend", "Checks data shapes in Python.", "pydantic pydantic-settings"),
    _t("Job queue", "backend", "Runs slow work in the background.", "bullmq bull celery"),
    _t("Email", "backend", "Sends email.", "nodemailer @emailjs/browser emailjs-com resend"),
    _t("Tree-sitter", "backend", "Parses source code into a syntax tree.", "tree-sitter tree-sitter-javascript tree-sitter-typescript"),

    _t("Prisma", "database", "Typed access to the database.", "prisma @prisma/client", r"\.prisma$"),
    _t("PostgreSQL", "database", "Relational database.", "pg psycopg psycopg2 psycopg2-binary asyncpg embedded-postgres"),
    _t("MySQL", "database", "Relational database.", "mysql mysql2 pymysql"),
    _t("SQLite", "database", "Database stored in one file.", "sqlite3 better-sqlite3"),
    _t("MongoDB", "database", "Document database.", "mongodb mongoose pymongo motor"),
    _t("Redis", "database", "Fast in-memory store.", "redis ioredis"),
    _t("Firebase", "database", "Hosted database and login from Google.", "firebase firebase-admin"),
    _t("Supabase", "database", "Hosted PostgreSQL with login.", "@supabase/supabase-js supabase"),
    _t("SQL ORM", "database", "Maps code objects to database tables.", "sqlalchemy sequelize typeorm drizzle-orm"),
    _t("SQL files", "database", "Database tables and queries.", paths=r"\.sql$"),

    _t("Claude (Anthropic)", "ai", "Language model that writes answers.", "anthropic @anthropic-ai/sdk"),
    _t("OpenAI", "ai", "Language model API.", "openai"),
    _t("Google Gemini", "ai", "Language model from Google.", "@google/generative-ai @google/genai google-generativeai google-genai",
       content=r"generativelanguage\.googleapis\.com"),
    _t("LangChain", "ai", "Connects models, data and tools.", "langchain @langchain/core langchain-core langchain-community"),
    _t("LlamaIndex", "ai", "Connects your documents to a model.", "llamaindex llama-index llama-index-core"),
    _t("Qdrant", "ai", "Vector database used to search by meaning.", "qdrant-client @qdrant/js-client-rest"),
    _t("Other vector search", "ai", "Searches text by meaning.", "chromadb pinecone @pinecone-database/pinecone faiss-cpu faiss"),
    _t("Embeddings", "ai", "Turns text into numbers that capture meaning.", "fastembed sentence-transformers"),
    _t("Machine learning", "ai", "Trains or runs models.", "torch tensorflow @tensorflow/tfjs transformers scikit-learn sklearn"),
    _t("Data analysis", "ai", "Works with tables and numbers.", "numpy pandas matplotlib"),

    _t("Docker", "devops", "Packages the app so it runs the same everywhere.",
       paths=r"(^|/)(Dockerfile(\..+)?|(docker-)?compose[^/]*\.ya?ml)$"),
    _t("GitHub Actions", "devops", "Runs checks and deployments automatically.", paths=r"^\.github/workflows/.+\.ya?ml$"),
    _t("Vercel", "devops", "Hosting and deployment.", "vercel @vercel/analytics @vercel/speed-insights", r"(^|/)vercel\.json$"),
    _t("Vite", "devops", "Development server and production build.", "vite @vitejs/plugin-react", r"(^|/)vite\.config\."),
    _t("Webpack", "devops", "Bundles files for the browser.", "webpack", r"(^|/)webpack\.config\."),
    _t("TypeScript", "devops", "Adds types to JavaScript and checks them.", "typescript", r"(\.tsx?|(^|/)tsconfig[^/]*\.json)$"),
    _t("ESLint", "devops", "Finds code mistakes and style problems.", "eslint", r"(^|/)(\.eslintrc[^/]*|eslint\.config\.[^/]+)$"),
    _t("Prettier", "devops", "Formats code the same way.", "prettier"),
    _t("Nodemon", "devops", "Restarts the server when code changes.", "nodemon"),

    _t("Jest", "testing", "Runs JavaScript tests.", "jest"),
    _t("Vitest", "testing", "Test runner for Vite projects.", "vitest"),
    _t("Mocha", "testing", "JavaScript test runner.", "mocha"),
    _t("Browser tests", "testing", "Clicks through the app like a user.", "cypress playwright @playwright/test"),
    _t("Testing Library", "testing", "Tests components the way users see them.", "@testing-library/react"),
    _t("API tests", "testing", "Sends test requests to the server.", "supertest"),
    _t("pytest", "testing", "Runs Python tests.", "pytest"),
    _t("Test files", "testing", "Code that checks other code.",
       paths=r"((^|/)(tests?|__tests__)/.+\.(js|jsx|ts|tsx|py)$|\.(test|spec)\.[jt]sx?$)"),
]


def _normal(package: str) -> str:
    return package.lower().replace("_", "-")


def _js_package(source: str) -> str:
    parts = source.split("/")
    return "/".join(parts[:2]) if source.startswith("@") else parts[0]


def declared_packages(files: dict[str, str]) -> dict[str, list[str]]:
    """Package name -> the manifest files that declare it."""
    found: dict[str, list[str]] = {}
    for path, text in sorted(files.items()):
        name = posixpath.basename(path).lower()
        packages: list[str] = []
        if name == "package.json":
            try:
                manifest = json.loads(text)
                for section in ("dependencies", "devDependencies", "peerDependencies"):
                    packages.extend(manifest.get(section) or {})
            except (ValueError, AttributeError, TypeError):
                continue
        elif name.startswith("requirements") and name.endswith(".txt"):
            packages = [m.group(1) for line in text.splitlines() if (m := REQUIREMENT.match(line))]
        elif name == "pom.xml" and "spring-boot" in text:
            packages = ["spring-boot"]
        for package in packages:
            found.setdefault(_normal(package), []).append(path)
    return found


def imported_packages(files: dict[str, str]) -> dict[str, set[str]]:
    """Package name -> the code files that import it."""
    found: dict[str, set[str]] = {}
    for path, text in files.items():
        if JS_FILE.search(path):
            names = [_js_package(source) for source in JS_IMPORT.findall(text)]
        elif path.endswith(".py"):
            names = [first or second for first, second in PY_IMPORT.findall(text)]
        else:
            continue
        for name in names:
            found.setdefault(_normal(name), set()).add(path)
    return found


def _expand(wanted: tuple[str, ...], present: set[str]) -> list[str]:
    """A name ending in * stands for every package that starts with it."""
    names = []
    for package in map(_normal, wanted):
        if package.endswith("*"):
            names.extend(sorted(p for p in present if p.startswith(package[:-1])))
        else:
            names.append(package)
    return names


def detect(files: dict[str, str]) -> dict:
    declared = declared_packages(files)
    imported = imported_packages(files)
    areas = {key: [] for key in AREAS}
    known: set[str] = set()

    for tech in CATALOG:
        used: set[str] = set()
        manifests: set[str] = set()
        for package in _expand(tech.packages, {*declared, *imported}):
            known.add(package)
            used |= imported.get(package, set())
            manifests |= set(declared.get(package, []))
        if tech.paths:
            used |= {path for path in files if re.search(tech.paths, path, re.IGNORECASE)}
        if tech.content:
            used |= {path for path, text in files.items()
                     if (JS_FILE.search(path) or path.endswith(".py")) and re.search(tech.content, text)}
        if used or manifests:
            areas[tech.area].append({
                "name": tech.name,
                "what": tech.what,
                "declared_in": sorted(manifests),
                "files": sorted(used)[:MAX_FILES_LISTED],
                "file_count": len(used),
            })

    result = []
    for key, label in AREAS.items():
        technologies = sorted(areas[key], key=lambda t: -t["file_count"])  # most used first
        paths = sorted({path for t in technologies for path in t["files"]})
        result.append({"key": key, "label": label, "technologies": technologies, "files": paths})
    return {"areas": result, "other": sorted(set(declared) - known)}

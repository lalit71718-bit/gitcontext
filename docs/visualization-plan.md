# GitContext: Platform Plan (visualization, health and security)

Status: **proposed, not built yet.** No fixed deadline: the aim is a production-quality platform,
built one tested phase at a time.

## Goal
Turn a repository imported from GitHub into an interactive map (architecture, dependencies,
call graphs, workflows) linked to the source code, with AI explanations and a health and
security score that shows developers what to improve.

## Main design rule
**The analyzer and scanners produce the facts. The AI only explains them.**
Every box, line and score comes from rules applied to the code, so the AI cannot invent a
dependency or change a score. Analysis runs on your computer and uses no Gemini requests.

## How it fits the current app

    GitHub -> backend (fetch files) -> AI service
                                        |- chunks + embeddings -> Qdrant        (exists)
                                        |- NEW analyzer -> code graph
                                        |- NEW scanners -> findings -> health score
    React <- backend <- graph, flow, impact and health endpoints

| Part | New pieces |
|---|---|
| AI service | `step8_graph/` (analyzers, graph, queries), `step9_health/` (scanners, scoring) |
| Backend | Routes that check ownership; stored analysis results and score history |
| Frontend | "Map" page and "Health" page |

## The code graph

| Item | Values |
|---|---|
| Nodes | folder, file, class, function, API route, database table, external service, package |
| Links | contains, imports, calls, handles route, reads, writes, requests |
| On every item | file path, start line, end line |
| On every link | `certain` or `likely` (a guess is drawn dashed) |

## Health and security score (0 to 100%)

| Category | Weight | Checks |
|---|---|---|
| Security | 40% | Committed passwords and keys, risky code patterns (SQL built from text, `eval`, unsafe HTML), packages with known vulnerabilities |
| Code quality | 25% | Very long files and functions, complex branching, circular dependencies, duplicated code |
| Testing | 15% | Test files present, CI configured, coverage report if the repository has one |
| Documentation | 10% | README, setup steps, licence, example settings file |
| Maintenance | 10% | Recent commits, old open pull requests, outdated packages, lock file |

Rules for a trustworthy score:
- Every lost point names the check, file, line and how to fix it, plus the points gained by fixing it.
- A critical security finding caps the total score, so good documentation cannot hide it.
- A check that could not run is shown as "not checked", never counted as passed.
- Secrets are masked on screen and never sent to the AI.
- The score is saved after each indexing run, so developers can see the trend.
- 100% means the checks passed. It does not prove the code is secure.

Known-vulnerability lookup needs an outside source, either GitHub's Dependabot alerts (needs
that permission and the feature enabled) or the public OSV database (package names and
versions are sent to it). This is chosen before that check is built.

## Languages
JavaScript / TypeScript / JSX first. Python second, to prove that another language plugs in.
COBOL and FORTRAN: the design allows them; full support needs its own later project.

## Phases

| # | Phase | You will see | Done when |
|---|---|---|---|
| 1 | Analyzer | A graph built while indexing | A sample project gives the expected files, functions, imports and calls |
| 2 | Map and source | Zoomable map. Click a box to see code; click code to highlight the box | Both directions work on a real repository |
| 3 | Dependencies and calls | Upstream and downstream view, call graph, search and filters | Choosing a function shows its callers and callees |
| 4 | Health and security | Score, category breakdown, findings with fixes, trend | A sample project with planted problems gets every one reported |
| 5 | Workflows | Function flowcharts and request paths from API to database | A sample API route traces to its table |
| 6 | AI and impact | "What is affected if I change this?", questions highlighted on the map, suggested fixes | Affected list comes from the graph; AI explains it with sources |
| 7 | Simplify and export | Grouping, abstraction levels; SVG, PNG, HTML and a health report | Large views stay readable and exports open correctly |
| 8 | More languages | Python analyzer and a guide for adding a language | A Python project produces a map without changing the map screen |
| 9 | Production readiness | See below | The checklist passes |

## Production readiness (phase 9)

| Area | Work |
|---|---|
| Security | Login token in an `httpOnly` cookie, read-only GitHub access through a GitHub App, review of permissions and rate limits |
| Reliability | Redis queue and worker, incremental re-indexing, retries, backups |
| Scale | Hosted PostgreSQL and Qdrant, limits per user, large-repository handling |
| Delivery | Git repository, automated tests in CI, Docker images, deployment guide |
| Operations | Structured logs, error monitoring, health checks |
| AI and privacy | A paid or self-hosted model for private code, user consent, data deletion |

Free tiers are enough to build and demonstrate this. Real customers will likely need paid
hosting and a model plan whose terms suit private code.

## Packages for phases 1 to 3 (free)

| From | Package | Use |
|---|---|---|
| PyPI | `tree-sitter`, `tree-sitter-javascript`, `tree-sitter-typescript` | Accurate parsing |
| npm | `@xyflow/react` | Interactive diagrams |
| npm | `@dagrejs/dagre` | Automatic layout |
| npm | `html-to-image` | SVG and PNG export (phase 7) |

## Honest limits
- Static analysis cannot resolve every call, for example names built while the program runs.
- Database and API detection starts with common patterns (Express, Prisma, SQL text, `fetch`).
- Pattern-based security checks can miss problems and can raise false alarms.
- "Business logic" labels written by AI are interpretations and are marked as such.

## Testing
Each phase gets automated tests on a sample project with known answers, then a browser check,
before the next phase starts.

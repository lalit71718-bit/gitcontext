# GitContext Backend

## Setup (from this folder)

1. `npm install`
2. Start PostgreSQL and Redis: `docker compose -f ../infrastructure/docker-compose.yml up -d`
3. If you have no `.env`, copy `.env.example` to `.env` and fill it in
4. `npx prisma migrate dev --name init`
5. Start the AI service (see `../ai-service/README.md`) with the same `AI_SERVICE_KEY` in both `.env` files
6. `npm run dev` (API) and, in a second terminal, `npm run worker`
7. `npm test`

## Indexing without Redis

Set `INDEXING_MODE=inline` in `.env`. The API then indexes repositories itself, one at a
time, so you need neither Redis nor `npm run worker`. Use it for development only: there
are no automatic retries, and a restart interrupts the job (start indexing again).

## API (prefix `/api`)

| Area | Endpoints |
|---|---|
| Health | `GET /health` |
| Auth | `POST /auth/oauth/{github,google}/start`, `/auth/oauth/{github,google}/finish`, `/auth/refresh`, `/auth/logout` |
| User | `GET, PATCH /users/me` |
| GitHub | `GET /github/auth-url`, `POST, DELETE /github/connect`, `GET /github/repositories`, `POST /github/webhook` |
| Repositories | `GET, POST /repositories`, `GET, DELETE /repositories/:id`, `POST /repositories/:id/index`, `GET /repositories/:id/{analysis,stack,files,content,readme,commits,pulls}`, `POST /repositories/:id/explain`, `GET /repositories/:id/commits/:sha`, `GET /repositories/:id/pulls/:number` |
| Chat | `GET, POST /conversations`, `GET, DELETE /conversations/:id`, `POST /conversations/:id/messages`, `/conversations/:id/review` |

Protected endpoints need the header `Authorization: Bearer <accessToken>`.

## GitHub setup

Create an OAuth app in GitHub developer settings with the callback URL
`http://localhost:5173/github/callback`. The frontend page at that address sends
`code` and `state` to `POST /api/github/connect`. Webhooks must use the
`application/json` content type.

## Login

Users log in with GitHub or Google only. For Google, create an OAuth client of type
"Web application" with the redirect URI `http://localhost:5173/auth/google/callback`,
then set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env`.

## Chat features

- Memory: the last 6 messages of a chat are sent with each new question.
- History questions (about commits, pull requests or changes) also get recent activity from GitHub.
- Review: checks the indexed code files for bugs, in batches.

## Notes

The `models` folder is empty because `prisma/schema.prisma` defines the models.

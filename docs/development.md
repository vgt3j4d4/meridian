# Development

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node | 22 LTS | |
| Python | 3.13 | Only needed for the AI service |
| Docker | any recent | PostgreSQL and Testcontainers |

## Running locally

```bash
docker compose up -d              # PostgreSQL on :5432
npm --prefix api run db:migrate
npm --prefix api run db:seed
npm --prefix api run start:dev    # API on :3000
npm --prefix web run dev          # Vite on :5173, proxied to :3000
```

The seed script creates a demo user and a populated story map, so the board has something
on it the moment it boots.

The AI service is optional and the board works without it:

```bash
uv sync --project ai
uv run --project ai fastapi dev ai/main.py     # :8000
```

## Configuration

Local defaults are committed — they point at a throwaway container. Secrets are read from
the environment and have no committed default:

| Variable | Purpose |
|---|---|
| `JWT_SECRET` | Signing key |
| `GITHUB_CLIENT_ID` / `_SECRET` | OAuth app credentials |
| `ANTHROPIC_API_KEY` | Read by the AI service only — never by `api/` or `web/` |
| `AI_SERVICE_URL` | Where Nest proxies AI requests |

`.env` is gitignored. `.env.example` documents the shape.

**The Anthropic key lives in exactly one place.** The browser never holds it, and neither
does the Nest service — Nest proxies to the AI service, which is the only process that
talks to the Claude API.

## Tests

```bash
npm --prefix api test          # unit — Vitest
npm --prefix api run test:e2e  # integration, real Postgres via Testcontainers
npm --prefix web test          # unit — Vitest + Testing Library
npm --prefix web run e2e       # Playwright
pytest ai/                     # AI service
```

Integration tests run against real PostgreSQL through Testcontainers. There is no SQLite
fallback: the schema depends on `gen_random_uuid()`, `TIMESTAMPTZ` semantics and index
behaviour that SQLite does not share, and a suite green against a database you do not
deploy tells you nothing about the one you do.

**The ranking tests are property-based**, not example-based. The thing being asserted is an
invariant — for any `a < b`, the generated key sorts strictly between them — and examples
cannot express that. See [`ranking.md`](ranking.md).

**AI features have their own eval suite** ([#56](https://github.com/vgt3j4d4/meridian/issues/56)),
separate from `pytest`. Deterministic assertions where behaviour is checkable, an
LLM-as-judge rubric where it is not. It gates CI on regression, because a prompt change
that degrades output quality produces no stack trace and no failing unit test.

## Database changes

Edit the Drizzle schema, then generate:

```bash
npm --prefix api run db:generate    # writes a new migration
npm --prefix api run db:migrate
```

Commit the generated migration. Never edit an applied one — correct it with a new
migration, because the alternative is environments whose history has silently diverged.

## Storybook and MSW

```bash
npm --prefix web run storybook
```

Board components are developed in isolation with MSW intercepting API calls, so a card can
be built without a running backend and the same handlers back the unit tests. One set of
mocks, two consumers.

## Debugging

Every request carries a correlation ID — in the `x-request-id` response header, in every
pino line the request produced, and in the `requestId` field of any error body.

```bash
docker compose logs api | grep 3f9c1a2e
```

pino output is JSON. Pipe it through `pino-pretty` locally; leave it as JSON in production
where something is parsing it.

# API

Base path `/api/v1`. JSON in, JSON out. The OpenAPI page is at `/api/docs` and is generated
from the same zod schemas the code validates with — it cannot drift from the
implementation, because there is only one definition.

## Authentication

**Users** sign in with GitHub OAuth and receive a JWT.

```http
GET  /api/v1/auth/github            → redirect to GitHub
GET  /api/v1/auth/github/callback   → sets the session, issues a JWT
```

```http
GET /api/v1/maps
Authorization: Bearer eyJ…
```

No password is ever stored. GitHub OAuth is also the honest choice for the audience — the
people who look at a story-mapping tool have GitHub accounts, and a registration form is a
reason to close the tab.

**Public share links** carry an opaque token and are read-only.

```http
GET /api/v1/public/m/{token}
```

Separate guard, separate route prefix. The public path cannot reach a write handler
because those handlers are not mounted under it.

## Errors — RFC 9457

Every error is `application/problem+json`.

```json
{
  "type": "https://meridian.app/problems/validation-failed",
  "title": "Validation failed",
  "status": 400,
  "detail": "2 fields are invalid",
  "instance": "/api/v1/stories/4f2c…/position",
  "requestId": "3f9c1a2e-…",
  "errors": [
    { "path": "beforeId", "message": "Expected uuid, received string" },
    { "path": "points",   "message": "Expected number, received string" }
  ]
}
```

`errors` is the flattened zod issue list, so client and server describe a bad field in the
same words. `requestId` matches the `x-request-id` header and every log line the request
produced.

| Status | When |
|---|---|
| 400 | zod parse failure, or a malformed body |
| 401 | Missing, expired or invalid token |
| 403 | Authenticated, but the map belongs to someone else |
| 404 | No such resource — also returned instead of 403 where existence is itself sensitive |
| 409 | Conflict, e.g. reordering against a parent that was deleted concurrently |
| 422 | Well-formed and valid, but rejected by a domain rule |
| 429 | Rate limit — AI endpoints, per user |

**403 versus 404.** Another user's map returns 404. A 403 would confirm the map exists,
which is a small enumeration oracle. Within your own data, 403 is used honestly.

## Reordering

The endpoint the whole board turns on.

```http
PATCH /api/v1/stories/{id}/position
{ "beforeId": "4f2c…", "afterId": "9a1b…", "parentId": "77de…" }
```

The client sends its **intent** — which neighbours the card was dropped between — and the
server computes the rank. The client never sends a rank. A rank computed on the client is
computed from a snapshot that may already be stale, and the server is the only party that
can see current state.

`beforeId` null means "first in the list", `afterId` null means "last". Both null means
the list has one card. `parentId` differing from the current parent is a cross-parent
move and is supported in the same call.

Response is the updated story, including its new rank. See [`ranking.md`](ranking.md).

## Validation

zod schemas live in `shared/` and are imported by both the API and the client. One
definition produces the runtime validation, the TypeScript types, and the OpenAPI document.

A `ZodValidationPipe` parses every request body at the controller boundary. The client
parses every response with the same schema — so a server that starts returning a different
shape produces a caught error at the boundary, not `undefined` three components deep.

## Conventions

- **Pagination** — `?cursor=&limit=50` on list endpoints. Cursor-based, because offset
  pagination skips and repeats rows when the underlying list is being reordered, which for
  this app is constantly.
- **Timestamps** — ISO-8601 with `Z`, always UTC.
- **Partial updates** — `PATCH` with only changed fields. `PUT` is not used.
- **Idempotency** — `DELETE` on an already-deleted resource returns 204.
- **AI endpoints** are rate-limited per user and capped on spend before the request ever
  reaches the AI service.

## Endpoint groups

| Group | Path | Auth |
|---|---|---|
| Auth | `/auth/**` | none |
| Maps | `/maps` | user |
| Epics / features / stories | `/epics`, `/features`, `/stories` | user |
| Reordering | `/{type}/{id}/position` | user |
| Personas / releases | `/maps/{id}/personas`, `/releases` | user |
| Sharing | `/maps/{id}/share` | user |
| Public map view | `/public/m/{token}` | share token |
| AI | `/ai/**` | user, rate-limited, SSE |

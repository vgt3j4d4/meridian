# Architecture

## Shape

Three deployables and a database.

```
┌──────────────┐  HTTPS/JSON  ┌──────────────┐  SQL  ┌────────────┐
│  React 19    │ ───────────▶ │  NestJS      │ ────▶ │ PostgreSQL │
│  (web/)      │ ◀─────────── │  (api/)      │ ◀──── │            │
└──────────────┘              └──────┬───────┘       └────────────┘
                                     │ SSE
                                     ▼
                              ┌──────────────┐       ┌────────────┐
                              │  FastAPI     │ ────▶ │ Claude API │
                              │  (ai/)       │ ◀──── │            │
                              └──────────────┘       └────────────┘
```

The browser never talks to the AI service directly. Nest is the only thing holding an API
key, and it is where auth, rate limiting and the spend cap live
([#58](https://github.com/vgt3j4d4/meridian/issues/58)).

### Why the AI service is separate

Not because "Python is where AI lives." Because an LLM call with thinking enabled runs
20–60 seconds, and a Nest request handler blocked for a minute is a handler not serving
the board — with a Postgres connection held open the whole time. The AI service has its
own timeout profile, its own retry policy, and its own failure domain: it can be down and
the board still works.

See [ADR 0003](decisions/0003-separate-service-for-ai-features.md).

## Modules in the API

Package-by-feature: `map`, `epic`, `feature`, `story`, `ranking`, `auth`, `sharing`. Each
holds its own controller, service and repository.

| Layer | Knows about | Never knows about |
|---|---|---|
| Controller | HTTP, zod schemas, guards | SQL, Drizzle, other features' internals |
| Service | Domain rules, transactions | HTTP, `Request`, `Response` |
| Repository | Drizzle, queries | Anything above it |

Drizzle row types stop at the service boundary. Controllers return objects validated
against the shared zod schemas — the same schemas the client parses responses with, so a
contract drift is a type error rather than a runtime surprise.

## State ownership on the client

The distinction the frontend is organised around: **who owns the truth.**

| | Server state | Client state |
|---|---|---|
| Owner | PostgreSQL | The browser tab |
| Examples | Maps, epics, features, stories, ranks | Selection, open dialogs, drag-in-flight, undo stack |
| Can go stale | Yes — someone else can change it | No — nobody else can observe it |
| Managed by | TanStack Query | Zustand with Immer |

**TanStack Query** owns everything the server owns. It is a cache with a staleness policy:
it dedupes concurrent requests for the same key, revalidates in the background, and gives
every query an explicit loading and error state instead of leaving them implicit. Closest
analogue in the Java world is a second-level cache — the point is not the fetch, it is the
policy around the fetch.

**Zustand** owns what only this tab knows. Which card is selected, whether the persona
dialog is open, what the undo stack holds. None of that belongs in Postgres and none of it
can go stale.

Keeping these in one store is the common mistake. Server data in a client store means
hand-writing cache invalidation, refetch-on-focus, and request dedup — which is TanStack
Query reimplemented, badly. See
[ADR 0004](decisions/0004-tanstack-query-and-zustand-not-one-store.md).

### Optimistic updates

A drag must feel instant, so the board updates before the server answers:

```
onMutate    snapshot the current cache, apply the move locally
onError     restore the snapshot — the card animates back
onSettled   invalidate, refetch, converge on the server's answer
```

The snapshot-and-restore is the whole mechanism. Without it, a failed reorder leaves the
board showing an order the database does not have.

## Request flow

```
Request
  └─▶ CorrelationIdMiddleware   assigns x-request-id, binds it to the pino child logger
      └─▶ AuthGuard             JWT for /api/**, share token for /api/public/**
          └─▶ ZodValidationPipe parses the body; a parse failure is a 400
              └─▶ Controller
                  └─▶ Service   transaction boundary, ownership check
                      └─▶ Repository
Response
  └─▶ ProblemDetailsFilter      maps thrown errors to RFC 9457
      └─▶ echoes x-request-id
```

Every log line carries the correlation ID, and it comes back in the response header and in
the body of any error. A bug report with a screenshot is enough to find every line the
request produced.

## Rendering: HTML, not canvas

The board is CSS grid and real DOM nodes. Canvas would make custom rendering easier and
would cost keyboard focus, screen-reader semantics, text selection, browser find, and
zoom — all of which would then have to be reimplemented, badly.

Consequence: the board must stay light enough that a few hundred cards do not choke the
DOM. Virtualisation is the escape hatch if it becomes a problem, not a thing to build
before it does.

## What is deliberately not here

No WebSocket layer, no CRDT, no real-time multiplayer cursors, no message queue, no
microservices beyond the one with a genuine latency justification. Concurrent editing is
handled by fractional indexing converging, not by a coordination protocol — see
[`ranking.md`](ranking.md).

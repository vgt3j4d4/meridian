# Architecture

## Shape

One deployable and a database.

```
┌──────────────────────────────────────────┐
│  Spring Boot (api/)                       │
│                                           │
│  /api/v1/**   REST, JSON                  │  SQL  ┌────────────┐
│  /**          the built Angular app       │ ────▶ │ PostgreSQL │
│               (web/ → static resources)   │ ◀──── │            │
└──────────────────────────────────────────┘       └────────────┘
          ▲
          │ HTTPS, same origin
     the browser
```

In production the Angular build is copied into the Spring Boot jar's static resources, and
one container serves both. Same origin means the session cookie needs no cross-site
configuration, there is no CORS policy to get wrong, and there is one thing to deploy and
roll back.

It runs on Google Cloud Run and scales to zero when idle; the database is Neon's free
PostgreSQL, which does the same. Sessions are stored in PostgreSQL with Spring Session JDBC,
because an instance that scales to zero loses its memory. See
[ADR 0012](decisions/0012-cloud-run-and-neon-for-hosting.md).

Locally they run apart: the Angular dev server on `:4200` proxies `/api` to Spring Boot on
`:8080`, so the browser still sees one origin and the cookie behaves the same way it does
in production.

## Packages in the API

Package-by-feature: `map`, `epic`, `feature`, `story`, `persona`, `scenario`, `iteration`,
`ranking`, `auth`, `sharing`. Each holds its own controller, service and repository.

| Layer | Knows about | Never knows about |
|---|---|---|
| Controller | HTTP, request/response records, `@Valid` | SQL, JPA entities, other features' internals |
| Service | Domain rules, transactions, ownership checks | HTTP, `HttpServletRequest`, `ResponseEntity` |
| Repository | Spring Data JPA, `JdbcClient`, queries | Anything above it |

JPA entities stop at the service boundary. Controllers take and return Java records, and
those records *are* the contract: springdoc renders them as OpenAPI, and the Angular client
and its types are generated from that document
([ADR 0009](decisions/0009-openapi-as-the-shared-contract.md)). A field renamed on the
server is a compile error in the client, not `undefined` three components deep.

CRUD goes through Spring Data JPA. The reorder and rebalance paths do not — they are a
single `UPDATE` and a batched rewrite respectively, written with `JdbcClient` so the SQL
that matters most is the SQL that is read
([ADR 0011](decisions/0011-jpa-for-crud-jdbcclient-for-ranking.md)). Restoring a deleted
item is a `JdbcClient` statement too, because Hibernate will not load a soft-deleted
entity ([ADR 0014](decisions/0014-soft-delete-for-undo.md)).

## State ownership on the client

The distinction the frontend is organised around is still **who owns the truth.**

| | Server state | Client state |
|---|---|---|
| Owner | PostgreSQL | The browser tab |
| Examples | Maps, epics, features, stories, personas, scenarios, iterations, ranks | Selection, open dialogs, drag-in-flight, undo stack |
| Can go stale | Yes — someone else can change it | No — nobody else can observe it |
| Held in | `BoardStore` (NgRx SignalStore) | Component signals, or a small signal service when shared |

The open board is one aggregate: a map and everything under it, loaded in one request.
`BoardStore` holds that copy, normalised with `withEntities`, and every mutation goes
through one of its methods. It is a copy, and the store's job includes the parts a query
cache would otherwise do: it reloads after mutations settle, when the tab regains focus,
and when the user navigates back to the board. See
[ADR 0010](decisions/0010-ngrx-signalstore-for-board-state.md).

What never goes in `BoardStore`: anything only this tab knows. Selection, dialogs and the
undo stack live in signals next to the components that use them.

### Optimistic updates

A drag must feel instant, so the board updates before the server answers:

```
before the call   snapshot the affected lists, apply the move locally
on error          restore the snapshot — the card animates back
on settle         reload, converge on the server's answer
```

The snapshot-and-restore is the whole mechanism. Without it, a failed reorder leaves the
board showing an order the database does not have.

### Undo and redo

Every `BoardStore` method records its inverse on a stack held in the tab
([#64](https://github.com/vgt3j4d4/meridian/issues/64)): a move records the card's old
neighbours, a rename the old title, a delete a restore. Undo replays the inverse through the
same store methods, so it is optimistic and rolls back on failure like any other change.

Delete is the case that shaped the server: it only marks the row, so its inverse is one
`UPDATE` rather than rebuilding a subtree from the client
([ADR 0014](decisions/0014-soft-delete-for-undo.md)). That is also why deleting from the
board needs no confirmation dialog — it offers Undo instead.

The stack is gone after a reload. Going back further than this session is what versions
are for (M9).

## Request flow

```
Request
  └─▶ CorrelationIdFilter       assigns X-Request-Id, puts it in the MDC
      └─▶ Spring Security       session for /api/v1/**, share token for /api/v1/public/**
          └─▶ @Valid            Bean Validation on the request record; a failure is a 400
              └─▶ Controller
                  └─▶ Service   @Transactional boundary, ownership check
                      └─▶ Repository
Response
  └─▶ ProblemDetailsAdvice      maps thrown exceptions to RFC 9457
      └─▶ echoes X-Request-Id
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

No WebSocket layer, no CRDT, no real-time multiplayer cursors, no message queue, no second
service. Concurrent editing is handled by fractional indexing converging, not by a
coordination protocol — see [`ranking.md`](ranking.md). The AI features that once
justified a second service are out of scope
([ADR 0008](decisions/0008-ai-features-out-of-scope.md)).

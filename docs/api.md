# API

Base path `/api/v1`. JSON in, JSON out. The OpenAPI page is at `/api/docs`, rendered by
springdoc from the controllers and the request and response records they use. The Angular
client and its types are generated from that same document, so the page cannot drift from
the implementation and the client cannot drift from the page
([ADR 0009](decisions/0009-openapi-as-the-shared-contract.md)).

## Authentication

**Users** sign in with GitHub through Spring Security's OAuth2 login.

```http
GET  /oauth2/authorization/github     → redirect to GitHub
GET  /login/oauth2/code/github        → callback; creates the session
GET  /api/v1/me                       → the signed-in user, or 401
POST /logout                          → ends the session
```

The paths are Spring Security's defaults, left as they are. After the callback the browser
holds an `HttpOnly`, `Secure`, `SameSite=Lax` session cookie and nothing else — no token in
`localStorage` for a script to read. The session itself is stored in PostgreSQL with Spring
Session JDBC, so it survives Cloud Run scaling to zero. Writes are protected by Spring Security's cookie-based
CSRF token, which Angular's `HttpClient` already knows how to send back as `X-XSRF-TOKEN`.
This is the proposed shape; the decision between a session and a JWT gets its own record
when [#30](https://github.com/vgt3j4d4/meridian/issues/30) is built.

No password is ever stored. GitHub OAuth is also the honest choice for the audience — the
people who look at a story-mapping tool have GitHub accounts, and a registration form is a
reason to close the tab.

**Public share links** carry an opaque token and are read-only.

```http
GET /api/v1/public/m/{token}
```

Separate security filter chain, separate route prefix. The public path cannot reach a write
handler because no write handler is mapped under it.

## Errors — RFC 9457

Every error is `application/problem+json`, built on Spring's `ProblemDetail`.

```json
{
  "type": "https://meridian.app/problems/validation-failed",
  "title": "Validation failed",
  "status": 400,
  "detail": "2 fields are invalid",
  "instance": "/api/v1/stories/4f2c…",
  "requestId": "3f9c1a2e-…",
  "errors": [
    { "path": "title",  "message": "must not be blank" },
    { "path": "points", "message": "must be greater than or equal to 0" }
  ]
}
```

`errors` is the flattened list of Bean Validation field errors. `requestId` matches the
`X-Request-Id` header and every log line the request produced. One
`@RestControllerAdvice` builds every one of these; no controller builds an error body by
hand.

| Status | When |
|---|---|
| 400 | Bean Validation failure, or a malformed body |
| 401 | No session, or an expired one |
| 403 | Authenticated, but not allowed — e.g. a write without a valid CSRF token |
| 404 | No such resource — also returned instead of 403 where existence is itself sensitive |
| 409 | Conflict, e.g. reordering against a parent that was deleted concurrently |
| 422 | Well-formed and valid, but rejected by a domain rule |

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

The same shape moves epics (`parentId` is the map), features (the epic) and iterations
(the map). Response is the updated item, including its new rank. See
[`ranking.md`](ranking.md).

For a story the body also carries `iterationId` — the lane the card was dropped in, `null`
for Unplanned. It is always sent, so a drop across lanes and features at once is still one
call and one row ([data model](data-model.md#cross-parent-moves)).

## Deleting and restoring

```http
DELETE /api/v1/stories/{id}           → 204, the story is marked deleted
POST   /api/v1/stories/{id}/restore   → 200, the restored story
```

The same pair exists for epics, features, personas and iterations. A delete only marks the
row ([ADR 0014](decisions/0014-soft-delete-for-undo.md)); everything beneath it disappears
from the board with it and comes back with it. There is no confirmation step — the client
deletes at once and offers Undo, and Undo calls `restore`.

A deleted item answers 404 to everything except `restore` and `DELETE`; deleting it again
is a 204. Restoring a live item is a no-op that returns it. Restoring an item whose parent
is still deleted is a 409; undo restores in reverse order, so that only happens if two tabs
disagree.

Maps are the exception: `DELETE /api/v1/maps/{id}` removes the map and everything in it
for real, and the client asks first. Deleting it again is a 404, because nothing is left.

## Story details

The board response carries what a note shows: each story's `personaIds` and its
`scenarioCount`. The rest loads when the story's flashcard opens.

```http
GET   /api/v1/stories/{id}            → the story, with its scenarios
PATCH /api/v1/stories/{id}
{
  "personaIds": ["0b3e…", "77a1…"],
  "scenarios": [
    {
      "name": "Pay with the only saved card",
      "steps": [
        { "keyword": "GIVEN", "text": "the shopper is signed in" },
        { "keyword": "AND",   "text": "the shopper has a saved card ending 4242" },
        { "keyword": "WHEN",  "text": "the shopper pays with the saved card" },
        { "keyword": "THEN",  "text": "the order is placed" }
      ]
    }
  ]
}
```

Partial updates as everywhere else, with one rule for collections: `personaIds` and
`scenarios`, when present, replace the story's whole set, in the order given. Links to
deleted personas are left alone, so they come back with the persona. Scenarios are
saved as a unit, which is why they are ordered by a plain position rather than a rank
([data model](data-model.md#scenarios)). A scenario whose first step is `AND` or `BUT` is a
422.

**Step suggestions** — steps already written elsewhere in the map, for the autocomplete:

```http
GET /api/v1/maps/{id}/steps?kind=GIVEN&q=the%20shopper&limit=8
→ [ { "text": "the shopper has a saved card ending 4242", "uses": 3 }, … ]
```

`kind` is what the step means, not the keyword on its row: for an And or But row the client
sends the kind of the step it continues. Results are distinct texts from live stories, most
used first. Picking one copies the text; nothing is shared between scenarios.

## Validation

Request bodies are Java records with Jakarta Bean Validation annotations, checked by
`@Valid` at the controller boundary. A failure never reaches the service.

The constraints travel with the contract: springdoc writes `@NotBlank`, `@Size` and `@Min`
into the OpenAPI document as `required`, `maxLength` and `minimum`, and the client's form
validators are written against those same numbers. For example, an epic, feature or story
title is `@Size(max = 120)` and `@Pattern(regexp = ".*\\S.*")` on the record, and
`maxLength: 120` and a `pattern` in the document. The pattern is what says "not blank",
which `required` cannot, and `@NotNull` goes on create records only, because a `PATCH`
leaves out the fields it does not change.

The client also parses responses with schemas generated from the document, so a server
that starts returning a different shape produces a caught error at the boundary, not
`undefined` three components deep.

## Conventions

- **Pagination** — `?cursor=&limit=50` on list endpoints. Cursor-based, because offset
  pagination skips and repeats rows when the underlying list is being reordered, which for
  this app is constantly.
- **Timestamps** — ISO-8601 with `Z`, always UTC.
- **Partial updates** — `PATCH` with only changed fields. `PUT` is not used.
- **Idempotency** — `DELETE` on an item already marked deleted returns 204; an id that is
  not yours, or never existed, is a 404. Maps are deleted for real, so they are the
  exception.

## Endpoint groups

| Group | Path | Auth |
|---|---|---|
| Sign-in | `/oauth2/**`, `/login/**`, `/logout` | none |
| Current user | `/me` | user |
| Maps | `/maps` | user |
| Board | `/maps/{id}/board` — the whole map in one response | user |
| Epics / features / stories | `/epics`, `/features`, `/stories` | user |
| Reordering | `/{type}/{id}/position` | user |
| Restoring | `/{type}/{id}/restore` | user |
| Personas / iterations | `/maps/{id}/personas`, `/maps/{id}/iterations` | user |
| Step suggestions | `/maps/{id}/steps` | user |
| Sharing | `/maps/{id}/share` | user |
| Public map view | `/public/m/{token}` | share token |

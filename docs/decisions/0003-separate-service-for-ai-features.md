# 0003 — A separate service for the AI features

**Status:** Superseded by [0008](0008-ai-features-out-of-scope.md) · 2026-12-14 (accepted 2026-08-18)

## Context

Meridian's AI features — drafting a map from a brief, gap analysis, splitting a story,
generating acceptance criteria — call the Claude API. The rest of the application is
TypeScript on Nest, and the obvious thing is to make those calls from Nest with the
TypeScript SDK.

The problem is latency. An LLM call with thinking enabled runs 20–60 seconds, and gap
analysis sends the whole map. A Nest request handler blocked for a minute is a handler not
serving the board, holding a Postgres connection from the pool the entire time. A handful
of concurrent AI requests can starve the pool that the actual product depends on.

## Decision

The AI features live in a separate FastAPI service (`ai/`) with its own process, its own
timeout profile, its own retry policy, and its own failure domain. Nest proxies to it over
SSE, and remains the only component holding an API key, doing auth, rate limiting and spend
capping ([#58](https://github.com/vgt3j4d4/meridian/issues/58)).

The AI service can be down and the board still works.

Pydantic v2 models do triple duty: they constrain Claude's output via
`client.messages.parse(..., output_format=…)`, they serve as FastAPI response models, and
they define the contract Nest validates against.

## Alternatives rejected

**Call Claude from Nest.** One less service, one less deployment, one less language.
Rejected on the latency argument above: it couples a 60-second operation to the request
path of a 50-millisecond application.

**A Nest background queue (BullMQ + Redis).** Solves the blocking problem without a second
language. Rejected because it adds Redis and a worker process — the same operational
surface as a second service — while keeping everything in one failure domain and gaining
none of the Python ecosystem the AI work benefits from.

**Serverless functions for the AI calls.** Reasonable, and rejected for cold starts on a
path that is already slow, plus a second deployment model to maintain for four endpoints.

**A stated non-reason.** An earlier draft of this decision justified the separate service
partly because "it puts Python on the CV." That is not an engineering reason, and if the
latency argument did not stand on its own the correct answer would be to call Claude from
Nest. It does stand on its own. The Python is a consequence, not the cause.

## Consequences

**Good.** Slow work is isolated from the interactive path. The AI service can be scaled,
restarted, rate-limited and deployed independently. It fails without taking the board with
it. The API key lives in exactly one process.

**Bad.** Three services instead of two: another deployment, another set of logs, another
thing to run locally. Cross-service calls need their own timeout and retry handling, and
the correlation ID has to be propagated by hand across the boundary.

**Also bad.** Schema definitions exist twice — zod in TypeScript, Pydantic in Python — and
nothing enforces that they agree. The mitigation is that Nest validates every AI response
against its own zod schema, so a drift surfaces as a caught error at the boundary rather
than as corrupt data on the board.

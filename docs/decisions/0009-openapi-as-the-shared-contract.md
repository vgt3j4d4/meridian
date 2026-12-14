# 0009 — OpenAPI as the shared contract

**Status:** Accepted · 2026-12-14

## Context

The old design had one definition of every request and response: zod schemas in `shared/`,
imported by both the client and the server. From one definition came the server's runtime
validation, the client's response parsing, the TypeScript types on both sides, and the
OpenAPI document. Drift between client and server was a type error.

A Java server ends that ([0007](0007-angular-and-spring-boot.md)). No schema is shared across
the two languages, and without a replacement the client's types become hand-written copies
of the server's records, which drift silently — the field renamed on one side shows up as
`undefined` on the other.

## Decision

**Code-first, generated client, checked in CI.**

1. The server's Java records, with their Bean Validation annotations, are the single
   definition.
2. springdoc renders them as an OpenAPI document. An integration test boots the application
   against a Testcontainers database and writes `/v3/api-docs` to `api/openapi.json`, which
   is committed.
3. orval generates, from that file, the Angular `HttpClient` services, the TypeScript types,
   and zod schemas the data layer uses to parse responses at the boundary. The output in
   `web/src/app/api/` is committed and never edited by hand.
4. CI runs both steps and fails on any diff. A contract change cannot merge without the
   client that matches it.

## Alternatives rejected

**Hand-written TypeScript interfaces.** The drift problem, with nothing to catch it.

**Contract-first.** Write the OpenAPI document by hand and generate both the Spring
interfaces and the client from it. A real alternative, common where separate teams own each
side. Rejected because here one person changes the controller and the client in the same
commit, and maintaining the YAML by hand is a second definition of what the records already
say. Code-first keeps the definition in the language that enforces it.

**openapi-generator's `typescript-angular` output, or ng-openapi-gen.** Both generate
Angular services. openapi-generator's output is verbose and its CLI is a Java process in the
web build. ng-openapi-gen is Angular-specific and clean, but generates types only, with
nothing to check a response against at runtime. orval produces the services and the runtime
schemas from one configuration.

**gRPC-web.** A typed contract by construction, and a protocol, proxy and tooling stack far
out of proportion to a CRUD board with one client.

## Consequences

**Good.** There is still one definition, and drift is a CI failure rather than a production
bug. The OpenAPI page is accurate by construction, because it is the input to the client
rather than documentation of it.

**Bad.** Two generation steps where there were none, and a contract change now shows up in
three places in a diff: the record, `openapi.json`, and the generated client. Generated code
gets skimmed in review rather than read.

**Weaker than what it replaces.** OpenAPI cannot express everything Bean Validation can. A
custom validator or a cross-field rule exists only on the server, and the client learns
about it from a 400 rather than from its own form validation. Exporting the document also
needs Docker in the build, because the application cannot boot without its database.

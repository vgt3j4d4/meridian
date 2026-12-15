# 0007 — Angular and Spring Boot, not React and NestJS

**Status:** Accepted · 2026-12-14

## Context

The stack was chosen in August: React 19 and Vite on the client, NestJS on the server, a
FastAPI service for the AI features. By December no application code existed — one issue
of 58 was closed, and it was repository hygiene. Changing the stack now costs documents.
After M2 it would cost a rewrite.

The reason to change it is not technical, and it is recorded as what it is. This project
exists to be a deployed, defensible piece of work in a stack its author wants to be hired
for. The author's other current work is already React, Vite and Python, so the original
stack demonstrated nothing that work does not. The roles being aimed at ask for Angular and
Java with Spring Boot, the most common enterprise pairing there is.

[ADR 0003](0003-separate-service-for-ai-features.md) called "it puts Python on the CV" a
non-reason for an architectural decision, and that still holds *inside* a stack. For a
portfolio project the stack itself is part of the requirement. What has to stand on
engineering grounds is every decision made within it, and those get their own records.

## Decision

- **`web/`** is Angular 22: standalone components, signals, zoneless change detection,
  Angular Material, the CDK for drag and drop.
- **`api/`** is Spring Boot 4 on Java 25, built with Maven.
- **One deployable.** Spring Boot serves the built Angular app; there is no separate web
  server and no cross-origin traffic.

Everything that was stack-neutral stands unchanged: fractional indexing
([0002](0002-fractional-indexing-over-integer-positions.md)), the branch model
([0006](0006-two-branch-model-develop-and-main.md)), the data model, the RFC 9457 error
contract, correlation IDs, and the order of the milestones.

## Alternatives rejected

**Keep React and NestJS.** The cheapest option — the documents exist. Rejected because it
shows what other work already shows.

**Angular with NestJS.** TypeScript end to end keeps the strongest property of the old
design: one zod schema on both sides of the wire. That is a real engineering argument and
this was the closest call. Rejected because the Java backend is half the point, and
[0009](0009-openapi-as-the-shared-contract.md) records what giving up the shared schema
costs.

**React with Spring Boot.** Keeps the familiar half familiar. Rejected because Angular is
the half that is new.

**Kotlin instead of Java.** A better language on the same platform, and Spring supports it
fully. Rejected because the postings ask for Java, and learning Kotlin and Spring at the
same time doubles the number of things that can be confusing at once.

**Gradle instead of Maven.** The build is one module with a handful of plugins. Gradle's
flexibility buys nothing here, and Maven is the default in the teams this is aimed at.

## Consequences

**Good.** The design work carries over: ranking, data model, API shape, error contract,
roadmap. Java 25's virtual threads make blocking I/O cheap, which simplifies more than one
later decision ([0008](0008-ai-features-out-of-scope.md)). One deployable means the session
cookie is same-origin and there is no CORS policy to get wrong.

**Bad.** The shared zod schemas are gone, and their replacement is weaker
([0009](0009-openapi-as-the-shared-contract.md)). TanStack Query and Zustand
([0004](0004-tanstack-query-and-zustand-not-one-store.md)) and Drizzle
([0005](0005-drizzle-over-prisma.md)) need replacing on their own merits
([0010](0010-ngrx-signalstore-for-board-state.md),
[0011](0011-jpa-for-crud-jdbcclient-for-ranking.md)).

**Also bad.** Two toolchains, JDK and Node, for anyone running the project. A JVM needs more
memory than a Node process: the smallest Fly.io machines are not enough, so hosting costs
more than it would have. Startup is slower, which makes deploys and integration tests
slower.

## Since

*Added 2026-12-15. The decision stands; the text above is as it was accepted.*

- **Hosting costs nothing after all.** The JVM still rules out the smallest instances, but
  the app moved from Fly.io to Cloud Run and Neon, where it sits inside the free tiers
  ([0012](0012-cloud-run-and-neon-for-hosting.md)). What the JVM costs now is cold starts,
  not money.
- **Tailwind CSS joined Angular Material.** Material still draws the controls; Tailwind does
  the board and the layout ([0013](0013-tailwind-alongside-angular-material.md)).

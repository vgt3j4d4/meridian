# Architecture decision records

One file per decision that had a real alternative. If there was only one sensible option,
it is not a decision and it does not belong here.

Format: [MADR](https://adr.github.io/madr/), lightly trimmed. Numbered sequentially, never
renumbered, never deleted. A decision that turns out to be wrong gets a new record that
supersedes it — the old one stays, because the reasoning that led to a mistake is worth
more than the absence of the mistake. A fact that changes under a decision that still
stands — a renamed entity, a grown schema — goes in a dated `## Since` section at the end
of the record, as in 0010 and 0011; the accepted text is not edited.

| # | Decision | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-fractional-indexing-over-integer-positions.md) | Fractional indexing over integer positions | Accepted |
| [0003](0003-separate-service-for-ai-features.md) | A separate service for the AI features | Superseded by 0008 |
| [0004](0004-tanstack-query-and-zustand-not-one-store.md) | TanStack Query and Zustand, not one store | Superseded by 0010 |
| [0005](0005-drizzle-over-prisma.md) | Drizzle over Prisma | Superseded by 0011 |
| [0006](0006-two-branch-model-develop-and-main.md) | Two-branch model: `develop` and `main` | Accepted |
| [0007](0007-angular-and-spring-boot.md) | Angular and Spring Boot, not React and NestJS | Accepted |
| [0008](0008-ai-features-out-of-scope.md) | The AI features are out of scope | Accepted |
| [0009](0009-openapi-as-the-shared-contract.md) | OpenAPI as the shared contract | Accepted |
| [0010](0010-ngrx-signalstore-for-board-state.md) | NgRx SignalStore for board state | Accepted |
| [0011](0011-jpa-for-crud-jdbcclient-for-ranking.md) | Spring Data JPA for CRUD, `JdbcClient` for ranking | Accepted, extended by 0014 |
| [0012](0012-cloud-run-and-neon-for-hosting.md) | Cloud Run and Neon for hosting | Accepted |
| [0013](0013-tailwind-alongside-angular-material.md) | Tailwind CSS alongside Angular Material | Accepted |
| [0014](0014-soft-delete-for-undo.md) | Deleting marks a row; undo clears the mark | Accepted |
| [0015](0015-release-age-window-for-npm.md) | A 7-day release-age window for npm installs | Accepted |

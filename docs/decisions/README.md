# Architecture decision records

One file per decision that had a real alternative. If there was only one sensible option,
it is not a decision and it does not belong here.

Format: [MADR](https://adr.github.io/madr/), lightly trimmed. Numbered sequentially, never
renumbered, never deleted. A decision that turns out to be wrong gets a new record that
supersedes it — the old one stays, because the reasoning that led to a mistake is worth
more than the absence of the mistake.

| # | Decision | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-fractional-indexing-over-integer-positions.md) | Fractional indexing over integer positions | Accepted |
| [0003](0003-separate-service-for-ai-features.md) | A separate service for the AI features | Accepted |
| [0004](0004-tanstack-query-and-zustand-not-one-store.md) | TanStack Query and Zustand, not one store | Accepted |
| [0005](0005-drizzle-over-prisma.md) | Drizzle over Prisma | Accepted |
| [0006](0006-two-branch-model-develop-and-main.md) | Two-branch model: `develop` and `main` | Accepted |

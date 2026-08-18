# Contributing

This is a personal project, but it is developed as if it were not. The conventions
below exist so the history stays readable and the CI signal stays honest.

## Before you start

Every unit of work is a GitHub issue, and every issue belongs to a milestone. If the
work you are about to do is not an issue, file it first. See
[the roadmap](docs/roadmap.md) for the milestone order.

## Branches

Two long-lived branches:

| Branch | Holds | Written by |
|---|---|---|
| `main` | What is in production | Merges from `develop` only |
| `develop` | Work that is finished but not released | Merges from feature branches |

`develop` is the default branch. Branch off it, one branch per issue, and open the PR
back into it.

```
feat/24-fractional-indexing
fix/71-rank-collision-on-cross-parent-move
chore/7-repo-hygiene
docs/adr-separate-ai-service
```

Both long-lived branches are protected. No direct commits to either — everything arrives
by pull request.

## Releasing

Shipping to production is a PR from `develop` into `main`. It is a real review, not a
formality: it is the last point at which everything going live is visible in one diff.

```
release: M4 — drag and drop with fractional ranking
```

Tag `main` after the merge (`v0.4.0`), and let the deploy fire from the tag rather than
from the branch, so what is running is always identifiable.

`main` never receives a feature branch directly. The one exception is a hotfix: branch
from `main`, PR into `main`, then merge `main` back into `develop` immediately so the fix
is not lost on the next release.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/). The type prefix drives
the changelog, so it is not decoration.

```
feat(api): compute ranks server-side on reorder
fix(web): keep focus on the dragged card after an optimistic rollback
test(api): assert concurrent reorders of one list converge
```

Reference the issue in the body, and close it there:

```
The client was sending a computed rank, which meant two clients
dragging into the same gap could produce identical keys.

fixes #26
```

## Pull requests

Every change goes through a PR, including your own. The checklist:

- [ ] CI is green — build, tests, lint
- [ ] New behaviour has a test that fails without the change
- [ ] Public API changes are reflected in the shared zod schemas and the OpenAPI output
- [ ] Schema changes ship as a Drizzle Kit migration, never as an edit to an applied one
- [ ] A decision with a real alternative got an ADR in `docs/decisions/`
- [ ] The issue is linked with `fixes #<id>`

Squash-merge. The PR title becomes the commit message, so write it as one.

## Tests

Run them before you open the PR — CI running them is not a substitute for you knowing.

```bash
npm --prefix api test          # unit — Vitest
npm --prefix api run test:e2e  # integration, against real Postgres via Testcontainers
npm --prefix web test          # unit — Vitest + Testing Library
npm --prefix web run e2e       # Playwright
pytest ai/                     # AI service
```

Integration tests run against real PostgreSQL through Testcontainers. There is no SQLite
fallback and no in-memory substitute — a test that passes against a database you do not
deploy is not evidence of anything.

## Code style

Formatting is enforced in CI, not in review. Run the formatter and move on.

- **TypeScript** — Prettier and ESLint. `strict` stays on, and so does
  `noUncheckedIndexedAccess`. No `any`; if a type is genuinely unknown it is `unknown`,
  and it gets narrowed.
- **Python** — ruff and mypy. Type hints on every signature, imports at the top grouped
  stdlib / third-party / local, constants in `UPPER_SNAKE_CASE` at module scope.
- **Layering** — controller → service → repository. Controllers do not touch the database,
  services do not know about HTTP, and Drizzle row types do not cross the controller
  boundary. Constructor injection only in Nest — it keeps a provider testable without the
  DI container, and makes an over-large dependency list visibly uncomfortable.
- **Schemas** — request and response shapes are zod schemas in `shared/`, imported by both
  sides. A DTO defined twice is a DTO that will disagree with itself.

## Documentation

Docs live next to the code and change with it. If a PR makes
[`docs/architecture.md`](docs/architecture.md) or
[`docs/data-model.md`](docs/data-model.md) wrong, fixing them is part of that PR.

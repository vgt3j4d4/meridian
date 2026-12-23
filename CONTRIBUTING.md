# Contributing

This is a personal project, but it is developed as if it were not. The conventions
below exist so the history stays readable and the CI signal stays honest.

## Before you start

Every unit of work is a GitHub issue, and every issue belongs to a milestone. If the
work you are about to do is not an issue, file it first. See
[the roadmap](docs/roadmap.md) for the milestone order.

The exception is a security problem: report it privately, as [SECURITY.md](SECURITY.md)
describes, never in a public issue.

Coding agents read [AGENTS.md](AGENTS.md) as well. It points them at these rules and the
docs, and lists the rules that are costly to break and that no tool checks.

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
docs/adr-openapi-contract
```

Both long-lived branches are protected by GitHub rulesets, with no bypass — the owner
included. No direct commits to either and no force pushes: everything arrives by pull
request. The rulesets also fix how each one merges. A PR into `develop` can only be
squashed; a PR into `main` can only be merged with a merge commit. Both require CI's
`api` and `web` checks to pass before a PR merges.

## Releasing

Shipping to production is a PR from `develop` into `main`. It is a real review, not a
formality: it is the last point at which everything going live is visible in one diff.

```
release: M4 — drag and drop with fractional ranking
```

A release merges with a merge commit, never a squash. A squash would put a commit on
`main` that `develop` does not have, and every later release PR would show work that is
already live.

Tag `main` after the merge (`v0.4.0`), and let the deploy fire from the tag rather than
from the branch, so what is running is always identifiable.

`main` never receives a feature branch directly. The one exception is a hotfix: branch
from `main`, PR into `main`, then merge `main` back into `develop` immediately so the fix
is not lost on the next release. That back-merge needs a merge commit, which `develop`'s
ruleset refuses: allow merge commits in it for that one PR, and take them away again
after.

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

Every change goes through a PR, including your own. The template asks for the issue it
closes (`Fixes #<id>`) and for this checklist:

- [ ] CI is green — build, tests, lint
- [ ] New behaviour has a test that fails without this change
- [ ] Public API changes are in the committed `api/openapi.json` and the regenerated client
- [ ] Schema changes ship as a new Flyway migration, not an edit to an applied one
- [ ] A decision with a real alternative got an ADR in `docs/decisions/`
- [ ] Docs that this change makes wrong have been updated

Squash-merge into `develop`. The PR title becomes the commit's title, so write it as one;
the branch's commit messages become its body, `fixes #<id>` included.

## Tests

Run them before you open the PR — CI running them is not a substitute for you knowing.

```bash
(cd api && ./mvnw verify)      # unit + integration, against real Postgres via Testcontainers
npm --prefix web test          # unit — Vitest
npm --prefix web run e2e       # Playwright
```

Integration tests run against real PostgreSQL through Testcontainers. There is no H2
fallback and no in-memory substitute — a test that passes against a database you do not
deploy is not evidence of anything.

## Code style

Formatting is enforced in CI, not in review. Run the formatter and move on.

- **Java** — Spotless with google-java-format, checked in `./mvnw verify`. Request and
  response types are records. `Optional` is a return type, never a field or a parameter.
- **TypeScript** — Prettier and ESLint with `angular-eslint`. `strict` and Angular's strict
  templates stay on, and so does `noUncheckedIndexedAccess`. No `any`; if a type is
  genuinely unknown it is `unknown`, and it gets narrowed.
- **Layering** — controller → service → repository. Controllers do not touch the database,
  services do not know about HTTP, and JPA entities do not cross the controller boundary.
  Constructor injection only in Spring — no field `@Autowired`. It keeps a bean testable
  without the container, and makes an over-large dependency list visibly uncomfortable.
  In Angular, `inject()` is the idiom; the same discomfort applies when the list grows.
- **Contract** — request and response shapes are Java records in their feature package.
  The TypeScript types are generated from them, never written by hand. A DTO defined twice
  is a DTO that will disagree with itself.

## Documentation

Docs live next to the code and change with it. If a PR makes
[`docs/architecture.md`](docs/architecture.md), [`docs/api.md`](docs/api.md) or
[`docs/data-model.md`](docs/data-model.md) wrong or incomplete — a new endpoint, table or
rule — updating them is part of that PR.

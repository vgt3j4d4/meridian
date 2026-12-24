# Instructions for coding agents

Meridian is a visual story-mapping tool: an Angular 22 app and a Spring Boot 4 API on
Java 25, over PostgreSQL 17, shipped as one container. Most of how the project works is
already written down. This file says where, and adds what an agent needs that those
documents leave out.

**Status:** both sides are scaffolded and nothing more. `api/` serves health and build info;
`web/` has its routes (`/maps`, `/maps/:id`, `/demo`, `/share/:token`, a not-found and an
error page), each rendering a placeholder. Each side has its own `AGENTS.md` for the rules that apply
to it alone: [api/AGENTS.md](api/AGENTS.md) and [web/AGENTS.md](web/AGENTS.md).

## Before changing anything

1. **Read the issue**, its checklist and the issues it links. Every change belongs to one
   issue in a milestone. If the work has none, ask for one rather than starting.
2. **Read [CONTRIBUTING.md](CONTRIBUTING.md).** Its branch, commit, pull-request and
   code-style rules apply to agents unchanged.
3. **Read what the change touches:**

   | Changing | Read |
   |---|---|
   | Anything | [Architecture](docs/architecture.md) |
   | Tables, entities, migrations | [Data model](docs/data-model.md) |
   | Endpoints, request and response records, errors | [API](docs/api.md) |
   | Anything that orders cards | [Ranking](docs/ranking.md) |
   | Setup, tests, the contract pipeline | [Development](docs/development.md) |

4. **Check [the decision records](docs/decisions/).** An accepted ADR is settled. If a
   change seems to need a different decision, stop and say so rather than working around
   it. A new decision with a real alternative gets a new ADR. An accepted record's text is
   never edited; a fact that changes under it goes in a dated `## Since` section, as the
   [decisions README](docs/decisions/README.md) describes.

## Commands

Each of these has been run. The pull request that makes another command work adds it here,
after running it. The rest of [development.md](docs/development.md) — the generated client,
Storybook, Playwright — describes what is still to be set up.

| Task | Command |
|---|---|
| Start PostgreSQL on `127.0.0.1:5442` | `docker compose up -d --wait` |
| Stop it, keeping the data | `docker compose down` |
| Unit tests, no Docker | `(cd api && ./mvnw test)` |
| Format check, unit and integration tests (needs Docker) | `(cd api && ./mvnw verify)` |
| Fix formatting | `(cd api && ./mvnw spotless:apply)` |
| Run the API on `:8080` | `(cd api && ./mvnw spring-boot:run)` |
| Install the web app's dependencies from the lockfile | `npm --prefix web ci` |
| Run the web app on `:4200`, `/api` proxied to `:8080` | `npm --prefix web start` |
| Web unit tests (Vitest, once without a terminal) | `npm --prefix web test` |
| ESLint and Prettier check | `npm --prefix web run lint` |
| Fix web formatting | `npm --prefix web run format` |
| Production build of the web app | `npm --prefix web run build` |
| Dependency advisories, moderate and up | `npm --prefix web run audit` |

Running the API needs the compose PostgreSQL. Its port, and how to move it, are in
[development.md](docs/development.md#running-locally).

## Rules no tool checks

Formatting, lint and types are left to Spotless, ESLint, Prettier and the compilers. These
are not, and breaking one costs more than a failed build.

**Schema**

- A merged Flyway migration is never edited. Correct it with a new `V<n>__<what>.sql`.
- The migration comes first and the entity follows it. Hibernate only validates
  (`ddl-auto=validate`); it never creates or alters a table.
- Every `rank` column is `TEXT COLLATE "C"`. Without the collation, `ORDER BY rank`
  disagrees with the code that generates the keys.
- Ids are UUIDs the client generates before it sends the create, so an optimistic note is
  the real note from the start. Entities implement `Persistable<UUID>`, so a create is one
  `INSERT`.
- The database cascades deletes. Entities carry no `CascadeType.REMOVE`.

**Ranking**

- The server computes every rank. The client sends where a card was dropped (`beforeId`,
  `afterId`, `parentId`), never a rank.
- Only `JdbcClient` code in the `ranking` package writes `rank`. `JdbcClient` anywhere
  else needs a reason JPA cannot meet.
- Ranking tests are property-based, with jqwik.

**Deleting**

- Deleting an epic, feature, story, persona or iteration sets `deleted_at` on that one
  row, and undo clears it. A map is really deleted, behind a confirmation. A story's
  scenarios are replaced as a set on every save.
- Hand-written SQL filters `deleted_at IS NULL` itself, because only JPA does it
  unprompted, and has a test with a deleted row in it. The rebalance is the exception: it
  rewrites deleted siblings too.

**API and contract**

- Another user's map is a 404, not a 403. A 403 would confirm that it exists.
- A change to a controller, or to a request or response record, ships in the same pull
  request as the regenerated `api/openapi.json` and `web/src/app/api/`.
- `web/src/app/api/` is generated. Never edit it by hand, and never write a TypeScript
  type for an API shape.

**Tests**

- Integration tests run against real PostgreSQL through Testcontainers. No H2, no
  in-memory database.
- New behaviour gets a test that fails without the change.

**Styling**

- Colours by role (`bg-surface`), never by palette name (`bg-white`), so dark mode needs
  no extra classes.
- `theme.scss` is the only Sass file. Material components are adjusted through Material's
  theming API, never with Tailwind's `!`.

**Dependencies**

- `web/.npmrc`'s 7-day release-age window stays on
  ([ADR 0015](docs/decisions/0015-release-age-window-for-npm.md)). An install that skips it
  says so in the pull request.
- An `allowScripts` entry becomes `true` only after its install script has been read, one
  package at a time, never with `--all`.
- `package.json` has no exact versions. `ng add` writes them; turn each into a `^` range.
- After a dependency change, `npm --prefix web run audit` passes. How to do all of this is in
  [development.md](docs/development.md#dependencies).

**Hosting**

- Production stays inside the free tiers
  ([ADR 0012](docs/decisions/0012-cloud-run-and-neon-for-hosting.md)): nothing that bills
  by the hour, such as a minimum instance.
- No secret in the repository or in a workflow. Deploys authenticate with Workload
  Identity Federation.

## Ask first

- Adding or upgrading a dependency, or changing the JDK, Node, Angular or Spring Boot
  version.
- Anything that leaves the machine: pushing, opening or merging a pull request, commenting
  on GitHub, creating cloud resources.

Work the issue does not cover goes in the pull request as a follow-up, not into the change.

## Finishing

- Run the tests, and say in the pull request which ones you ran.
- Update the documents the change makes wrong in the same pull request, this one included.

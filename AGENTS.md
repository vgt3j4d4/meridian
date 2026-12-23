# Instructions for coding agents

Meridian is a visual story-mapping tool: an Angular 22 app and a Spring Boot 4 API on
Java 25, over PostgreSQL 17, shipped as one container. Most of how the project works is
already written down. This file says where, and adds what an agent needs that those
documents leave out.

**Status:** only `docs/` exists. `api/` arrives with #3 and `web/` with #1, and each gets
its own `AGENTS.md` for the Spring or Angular rules that apply to one side only.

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

None yet: there is no code to build or test. The commands in
[development.md](docs/development.md) describe what M1 sets up, and do not work today.
The pull request that makes a command work adds it here, after running it.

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

# Development

## Prerequisites

| Tool | Version | Notes |
|---|---|---|
| JDK | 25 | Any distribution. Homebrew's `openjdk@25` is keg-only — point `JAVA_HOME` at it |
| Node | 26 LTS | `nvm use` reads `.nvmrc`. If you stay on 24, Angular 22 needs 24.15 or later |
| npm | 11.21 or later | `npm install -g npm@11` if yours is older. `web/` refuses older ones, which would ignore its supply-chain settings |
| Docker | any recent | PostgreSQL and Testcontainers |

Maven is not a prerequisite: `api/mvnw` downloads the pinned version.

## Running locally

```bash
docker compose up -d --wait           # PostgreSQL on 127.0.0.1:5442
(cd api && ./mvnw spring-boot:run)    # API on :8080 — Flyway migrates on boot
npm --prefix web ci                   # first time, and after the lockfile changes
npm --prefix web start                # ng serve on :4200, /api proxied to :8080
```

`compose.yaml` runs only PostgreSQL; the API and the web app run on the host. `docker
compose down` stops the database and keeps its data; `docker compose down -v` deletes it.

The database listens on host port 5442 rather than 5432, so it can run alongside other
projects' databases. If 5442 is taken, export `MERIDIAN_DB_PORT` in the shell before both
commands: Compose and the `dev` profile each read it. Don't put it in `api/.env`, which
Compose does not read.

Open `http://localhost:4200`. The proxy means the browser sees one origin, as it does in
production, so the session cookie behaves the same way in both.

The `dev` profile, active by default locally, adds a repeatable Flyway seed with a demo user
and a populated story map, so the board has something on it the moment it boots.

## Dependencies

`web/.npmrc` sets `min-release-age=7`, so npm resolves only versions published at least seven
days ago ([ADR 0015](decisions/0015-release-age-window-for-npm.md)). A version newer than
that fails with `ETARGET ... with a date before`, which is the window working, not a missing
package. For an urgent security fix, exempt only that package for the one install, and say
so in the pull request. Its new transitive dependencies stay inside the window; a glob such as
`'@angular-eslint/*'` covers a family released together:

```bash
npm --prefix web install <package>@<version> --min-release-age-exclude=<package>
```

`strict-allow-scripts=true` fails an install when a dependency has an install script that
`allowScripts` in `web/package.json` doesn't cover. Approve or deny it with
`npm --prefix web install-scripts approve|deny <package>`, after reading the script. Every
entry there is `false`: each of those packages ships a prebuilt binary, and the
build works without its script.

`ng add` writes exact versions, the ones its release was built with, and those can carry
advisories that later versions fix. Turn each into a `^` range, and run
`npm --prefix web run audit` after any dependency change. If an advisory sits in a transitive
dependency no range can reach, `overrides` in `package.json` is the fallback.

## Configuration

Local defaults are committed in `application-dev.yml` — they point at the compose
database. Secrets are read from the environment and have no committed default:

| Variable | Purpose |
|---|---|
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | OAuth app credentials |
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | Production only — the Neon connection; local uses the compose defaults |

The `dev` profile reads `api/.env` through `spring.config.import=optional:file:.env[.properties]`,
when it runs from `api/`. `.env` is gitignored; copy `api/.env.example` to start one.

## Tests

```bash
(cd api && ./mvnw test)        # unit — JUnit, Mockito, jqwik
(cd api && ./mvnw verify)      # unit + integration, real Postgres via Testcontainers
npm --prefix web test          # unit — Vitest
npm --prefix web run e2e       # Playwright
```

Integration tests run against real PostgreSQL through Testcontainers, wired with
`@ServiceConnection`. There is no H2 fallback: the schema depends on `gen_random_uuid()`,
`TIMESTAMPTZ` semantics, text collation for rank ordering, and index behaviour that H2 does
not share, and a suite green against a database you do not deploy tells you nothing about
the one you do.

**The ranking tests are property-based**, with jqwik, not example-based. The thing being
asserted is an invariant — for any `a < b`, the generated key sorts strictly between them —
and examples cannot express that. See [`ranking.md`](ranking.md).

## CI

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs on every pull request, on
pushes to `develop` and `main`, and by hand. It runs two jobs on GitHub's Ubuntu runners,
which are free for a public repository and have Docker for Testcontainers. Each one runs
the commands above:

- **`api`** — `./mvnw verify`: Spotless, unit tests, integration tests against PostgreSQL 17.
  When it fails, the Surefire and Failsafe reports are uploaded for seven days.
- **`web`** — `npm ci`, then `lint`, `build` and `test`. `ng test` type-checks the specs as
  well as the app.

Both are required checks in the `develop` and `main` rulesets, so a pull request merges
only when both pass. The workflow has no `paths` filters, because a required check that a
filter skipped would stay pending and block the merge. Actions are pinned to commit SHAs,
with the tag in a comment beside each one.

## Database changes

Write a new migration, then restart the API — Flyway applies it on boot:

```
api/src/main/resources/db/migration/V7__story_scenarios.sql
```

Then change the entity to match. Hibernate runs with `ddl-auto=validate`, so an entity that
disagrees with the schema fails at startup rather than at the first query that touches it.

Never edit an applied migration — correct it with a new one. Flyway checksums applied files
and refuses to boot if one has changed, which is the point.

## The API contract

The OpenAPI document is generated from the code and committed, and the Angular client is
generated from the document. After changing a controller or a request/response record:

```bash
(cd api && ./mvnw verify)            # an integration test writes api/openapi.json
npm --prefix web run generate:api    # orval regenerates web/src/app/api/
```

Commit both. CI runs the same two steps and fails if either produces a diff, so a contract
change cannot land without the client that matches it. See
[ADR 0009](decisions/0009-openapi-as-the-shared-contract.md).

## Storybook and MSW

```bash
npm --prefix web run storybook
```

Board components are developed in isolation with MSW intercepting API calls, so a card can
be built without a running backend and the same handlers back the unit tests. One set of
mocks, two consumers.

## Debugging

Every request carries a correlation ID — in the `X-Request-Id` response header, in the MDC
of every log line the request produced, and in the `requestId` field of any error body.

Locally the console log is human-readable. The `prod` profile switches it to structured
JSON (`logging.structured.format.console=ecs`), where something is parsing it:

```bash
gcloud logging read 'jsonPayload.requestId="3f9c1a2e"' --limit 50
```

# 0005 — Drizzle over Prisma

**Status:** Superseded by [0011](0011-jpa-for-crud-jdbcclient-for-ranking.md) · 2026-12-14 (accepted 2026-08-18)

## Context

The API needs a way to talk to PostgreSQL with TypeScript types that do not drift from the
schema. Prisma is the default choice in the Node ecosystem and the one most people expect.

The reordering path shapes this decision more than anything else. It needs single-statement
updates, a composite index on `(parent_id, rank)` used deliberately, and — for the last-used
and rebalance queries — SQL that is not a common ORM shape.

## Decision

Drizzle ORM, with Drizzle Kit for migrations.

Schema defined in TypeScript, types inferred from it, migrations generated and committed.
Queries are typed but stay recognisably SQL, and dropping to raw SQL where it is warranted
does not mean leaving the type system.

## Alternatives rejected

**Prisma.** Better documentation, larger community, better tooling, and the thing most
teams use. Rejected on three specifics: it runs a separate query engine binary rather than
just being a library; its generated client is a build step in the middle of the dev loop;
and the moment a query needs something the query builder does not express, `$queryRaw`
drops the type safety that was the reason for adopting it. The reorder and rebalance
queries are exactly that kind of query.

**TypeORM.** Decorator-based, familiar from the Java world, and the default many Nest
tutorials assume. Rejected for its migration story and for active-record patterns that
blur the repository boundary this codebase keeps strict.

**Raw `pg` with hand-written types.** Total control, and the types are a lie the moment
someone changes the schema without changing them. The whole point is that the types are
derived, not maintained.

**Kysely.** A genuinely close call — an excellent typed query builder. Drizzle wins on
having migrations in the box; Kysely leaves that to a separate tool.

## Consequences

**Good.** One schema definition produces the types and the migrations. Queries look like
SQL, so the reorder path is readable by someone who knows PostgreSQL but not this ORM. No
codegen step in the dev loop, no query-engine binary in the container.

**Bad.** Smaller community than Prisma, so unusual problems have fewer existing answers.
The relational-query API is younger and less ergonomic than Prisma's `include`. Drizzle
Kit's generated migrations need reading before committing — it occasionally proposes a
destructive change where a safe one exists, which is a habit to build rather than a
blocker.

**Interview note.** "Why not Prisma" is a question this choice invites. The answer is the
query-engine binary and the `$queryRaw` type cliff, not that Prisma is bad — it is the more
sensible default for most applications.

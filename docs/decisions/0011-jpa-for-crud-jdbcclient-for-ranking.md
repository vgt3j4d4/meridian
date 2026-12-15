# 0011 — Spring Data JPA for CRUD, `JdbcClient` for ranking

**Status:** Accepted · 2026-12-14 · Supersedes [0005](0005-drizzle-over-prisma.md) · Extended
by [0014](0014-soft-delete-for-undo.md)

## Context

[0005](0005-drizzle-over-prisma.md) chose Drizzle because of the reordering path: it needs
single-statement updates, a deliberate use of the `(parent_id, rank)` index, and — for
neighbour lookup and rebalancing — SQL that is not a common ORM shape. The move to the JVM
([0007](0007-angular-and-spring-boot.md)) keeps those needs and changes the options: Spring
Data JPA, Spring Data JDBC, jOOQ, MyBatis, or `JdbcClient` alone.

Everything else is ordinary CRUD on seven tables.

## Decision

**Two styles, split by a rule.**

- **Spring Data JPA** for CRUD. Entities stay below the service layer, Hibernate runs with
  `ddl-auto=validate` against the Flyway schema, cascades are done by the database, and
  `open-in-view` is off so lazy loading can never reach a controller. The board loads with
  one query per table for the map, assembled in the service — not by walking an entity
  graph.
- **`JdbcClient`** for anything that writes `rank`: the single-row reorder, neighbour
  lookup, and the rebalance rewrite. These live in the `ranking` package and are the only
  code that writes that column.

## Alternatives rejected

**jOOQ.** The closest analogue to Drizzle: typed SQL derived from the schema. A close call.
Rejected because its code generation runs against a live schema, which puts Flyway and a
database in every build, and the ranking queries are few enough — three or four — to write
and test by hand. JPA is also what the Spring teams this project is aimed at use; that is
stated, not leaned on.

**Spring Data JDBC.** Aggregate-oriented, no lazy loading, no persistence context —
attractive. Rejected because it saves an aggregate by deleting and reinserting its children.
With the map as the aggregate, one drag would rewrite every story on the board, which is the
integer-renumbering problem from [0002](0002-fractional-indexing-over-integer-positions.md)
in a different shape. Making every level its own aggregate root removes most of what it
offers.

**`JdbcClient` for everything.** Total control and very readable. Rejected for the row
mapping and partial-update boilerplate across seven tables, which is exactly what JPA
removes.

**JPA for everything, the reorder included.** Load the story, set its rank, let dirty
checking flush. It works, but it is a `SELECT` and then an `UPDATE`, and rebalancing becomes
N entity updates. The reorder is the one path where the exact SQL *is* the design — see
[the data model](../data-model.md#cross-parent-moves).

## Consequences

**Good.** CRUD costs almost nothing to write. The hot path runs exactly the SQL the documents
describe and the tests assert.

**Bad.** Two data-access styles in one codebase, and a reader has to know which to use. The
rule is short — anything that writes `rank` goes through `JdbcClient` in `ranking` — but it
is a rule, and it will need defending in review.

**Watch for this.** A `JdbcClient` update bypasses Hibernate's persistence context, so an
entity loaded earlier in the same transaction still holds the old rank. A reorder runs in
its own transaction and returns its result from the statement's `RETURNING` clause; it never
reads the entity back in the same context.

**Interview note.** "Why not jOOQ" is the question this invites. The answer is build-time
code generation against a live database for three queries — not that jOOQ is worse. For a
codebase where most of the SQL matters, it would be the better choice.

## Since

*Added 2026-12-15. The decision stands; the text above is as it was accepted.*

- **Ten tables, not seven.** Personas with their link to stories, and Gherkin scenarios
  with their steps, came with the board design. More CRUD only makes the case for JPA
  stronger.
- **`JdbcClient` does two jobs that are not ranking.** Restoring a soft-deleted row
  ([0014](0014-soft-delete-for-undo.md)), because Hibernate will not load one, and the
  step-suggestion query ([data model](../data-model.md#scenarios)). So the review rule
  becomes: `rank` is written only through `JdbcClient` in `ranking`, and `JdbcClient`
  elsewhere needs a reason JPA cannot meet. Hand-written SQL must also filter
  `deleted_at IS NULL` itself, which JPA does unprompted.

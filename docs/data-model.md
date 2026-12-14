# Data model

## Overview

```
User ──▶ Map                "Checkout redesign"
          ├─ Epic           (title, rank)
          │    └─ Feature   (title, rank)
          │         └─ Story (title, description, points, role, iteration, rank)
          ├─ Role           (name, description, colour)
          └─ Iteration      (name, rank)          swimlanes across the board
```

Four levels, each ordered among its siblings by `rank`. Everything hangs off `map`, and
every map has exactly one owner — so the ownership check is one join, not a per-feature
judgement call.

## The rank column

```sql
rank TEXT COLLATE "C" NOT NULL
```

Text, not a number. It holds a lexicographically-ordered fractional index; the reasoning
is in [`ranking.md`](ranking.md) and it is the single most important decision in this
schema.

**`COLLATE "C"` is not optional.** The keys are base-62, mixing digits, upper and lower
case, and the algorithm assumes they sort by byte value: `"Z" < "a"`. A locale collation
such as `en_US.UTF-8` sorts case-insensitively first, so `ORDER BY rank` would return an
order the ranking code never produced. The `"C"` collation compares bytes, which is also
what Java's `String.compareTo` does for ASCII, so the database and the code that generates
the keys agree on what "between" means.

Every ordered table carries one, and every ordered table has a composite index on
`(parent_id, rank)` so the ordering query is an index scan:

```sql
SELECT * FROM story WHERE feature_id = :featureId ORDER BY rank;
```

`rank` is unique per parent but **not** globally, and the uniqueness is deliberately not
enforced by a constraint. Two concurrent inserts into the same gap generating the same key
is possible-but-vanishingly-rare, and a unique violation would turn a cosmetic tie into a
failed drag. Ties break by `id` and resolve on the next rebalance.

## Stories

```sql
story (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_id   UUID NOT NULL REFERENCES feature ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT,
  points       SMALLINT,
  role_id      UUID REFERENCES role ON DELETE SET NULL,
  iteration_id UUID REFERENCES iteration ON DELETE SET NULL,
  rank         TEXT COLLATE "C" NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

**UUIDs, not sequential integers.** The client generates the id before the server has
acknowledged the create, so an optimistically-rendered card is a real card from the moment
it appears — no reconciling a temporary id with a real one once the response lands.

That has one JPA consequence worth knowing. An entity whose id is already set looks
*existing* to Spring Data, so `save()` would run a `SELECT` and then a merge instead of an
insert. Entities implement `Persistable<UUID>` with an `isNew` flag that is true until the
entity is first persisted or loaded, so a create is one `INSERT`.

**`points` is nullable and unconstrained.** Teams use Fibonacci, t-shirt sizes, or nothing
at all. A `CHECK` constraint encoding one estimation religion would be wrong for most
users of the tool.

**Role and iteration are `SET NULL` on delete**, not `CASCADE`. Deleting a role must
never delete the stories assigned to it — that is a destructive surprise, and the recovery
is restoring from a backup.

**Everything below a map is `CASCADE`.** Deleting a map deletes its epics, their features,
and their stories. That one *is* what the user means.

The database does the cascading, not JPA. The mappings carry no `CascadeType.REMOVE`;
deleting a map is one `DELETE`, and PostgreSQL removes the rows beneath it. A JPA cascade
would load every story into memory to delete them one by one.

## Cross-parent moves

A story can be dragged into a different feature, which changes `feature_id` and `rank`
together. Both are written in the same statement:

```sql
UPDATE story SET feature_id = :featureId, rank = :rank, updated_at = now() WHERE id = :id;
```

One row, one statement, one transaction — written with `JdbcClient`, not through the
entity, so that it stays exactly this statement. The old parent is not touched — nothing about it
changes, because no sibling's rank depends on any other sibling's rank. This is the
property that makes the whole approach worth the trouble.

## Sharing

```sql
map (
  …
  share_token   TEXT UNIQUE,      -- NULL until sharing is enabled
  share_enabled BOOLEAN NOT NULL DEFAULT false
)
```

A read-only public link ([#33](https://github.com/vgt3j4d4/meridian/issues/33)). The token
is nullable because most maps are never shared, and `share_enabled` is separate from the
token's existence so revoking does not have to destroy the token — turn it off, turn it
back on, same URL.

Rotating is a different action from revoking, and generates a new token.

## Migrations

Flyway, forward-only, hand-written SQL in `api/src/main/resources/db/migration/`, named
`V<n>__<what>.sql`. An applied migration is never edited — a mistake is corrected by a new
migration. Flyway checksums every applied file, so an edit fails the next boot rather than
diverging quietly.

The migrations are the source of truth and the entities are checked against them:
Hibernate runs with `ddl-auto=validate`, so an entity that disagrees with the schema fails
at startup, in the test suite, before it can fail in production. Hibernate never creates or
alters a table.

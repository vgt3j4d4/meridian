# Data model

## Overview

```
User ──▶ Map                "Checkout redesign"
          ├─ Epic           (title, rank)
          │    └─ Feature   (title, rank)
          │         └─ Story (title, description, points, persona, release, rank)
          ├─ Persona        (name, description, colour)
          └─ Release        (name, rank)          swimlanes across the board
```

Four levels, each ordered among its siblings by `rank`. Everything hangs off `map`, and
every map has exactly one owner — so the ownership check is one join, not a per-feature
judgement call.

## The rank column

```sql
rank TEXT NOT NULL
```

Text, not a number. It holds a lexicographically-ordered fractional index; the reasoning
is in [`ranking.md`](ranking.md) and it is the single most important decision in this
schema.

Every ordered table carries one, and every ordered table has a composite index on
`(parent_id, rank)` so the ordering query is an index scan:

```sql
SELECT * FROM story WHERE feature_id = $1 ORDER BY rank;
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
  persona_id   UUID REFERENCES persona ON DELETE SET NULL,
  release_id   UUID REFERENCES release ON DELETE SET NULL,
  rank         TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
)
```

**UUIDs, not sequential integers.** The client generates the id before the server has
acknowledged the create, so an optimistically-rendered card is a real card from the moment
it appears — no reconciling a temporary id with a real one once the response lands.

**`points` is nullable and unconstrained.** Teams use Fibonacci, t-shirt sizes, or nothing
at all. A `CHECK` constraint encoding one estimation religion would be wrong for most
users of the tool.

**Persona and release are `SET NULL` on delete**, not `CASCADE`. Deleting a persona must
never delete the stories assigned to it — that is a destructive surprise, and the recovery
is restoring from a backup.

**Everything below a map is `CASCADE`.** Deleting a map deletes its epics, their features,
and their stories. That one *is* what the user means.

## Cross-parent moves

A story can be dragged into a different feature, which changes `feature_id` and `rank`
together. Both are written in the same statement:

```sql
UPDATE story SET feature_id = $1, rank = $2, updated_at = now() WHERE id = $3;
```

One row, one statement, one transaction. The old parent is not touched — nothing about it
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

Drizzle Kit, forward-only, generated from the schema and then committed. An applied
migration is never edited — a mistake is corrected by a new migration.

The schema file is the source of truth and the migrations are its history. Editing a
migration to match the schema, rather than generating a new one, is how the two silently
diverge across environments.

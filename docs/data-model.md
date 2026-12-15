# Data model

## Overview

```
User ──▶ Map                "Checkout redesign"
          ├─ Epic           (title, rank)
          │    └─ Feature   (title, rank)
          │         └─ Story (title, description, points, iteration, rank)
          │              ├─ personas      several, through story_persona
          │              └─ Scenario      (name, position)
          │                   └─ Step     (keyword, kind, text, position)
          ├─ Persona        (name, description, colour)
          └─ Iteration      (name, rank)          lanes across the stories
```

Four levels, each ordered among its siblings by `rank`, and beneath stories their Gherkin
scenarios, ordered by a plain position ([why](#scenarios)). Everything hangs off `map`, and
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
  iteration_id UUID REFERENCES iteration ON DELETE SET NULL,   -- NULL: Unplanned
  rank         TEXT COLLATE "C" NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at   TIMESTAMPTZ                                  -- NULL while live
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

**Iteration is `SET NULL` on delete**, not `CASCADE`. Deleting an iteration must never
delete the stories planned in it — that is a destructive surprise, and the recovery is
restoring from a backup. A story with no iteration sits in the Unplanned lane.

**Everything below a map is `CASCADE`.** Deleting a map deletes its epics, their features,
and their stories. That one *is* what the user means.

The database does the cascading, not JPA. The mappings carry no `CascadeType.REMOVE`;
deleting a map is one `DELETE`, and PostgreSQL removes the rows beneath it. A JPA cascade
would load every story into memory to delete them one by one.

These rules apply when rows are really removed: when a map is deleted, or if deleted rows
are ever purged. Deleting from the board only marks a row — see below.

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

Iterations are lanes on the same board
([#36](https://github.com/vgt3j4d4/meridian/issues/36)), so a drop can also change the
lane. `iteration_id` is written in the same statement:

```sql
UPDATE story SET feature_id = :featureId, iteration_id = :iterationId, rank = :rank,
                 updated_at = now()
WHERE id = :id;
```

A story's rank only has to be right among the stories that share its feature and its lane:
the board orders each feature's column by lane first, then by rank.

## Deleting, and undoing it

```sql
deleted_at TIMESTAMPTZ   -- on epic, feature, story, persona and iteration; NULL while live
```

Every board action can be undone ([#64](https://github.com/vgt3j4d4/meridian/issues/64)),
deletes included, so a delete from the board sets `deleted_at` on one row instead of
removing anything ([ADR 0014](decisions/0014-soft-delete-for-undo.md)). Nothing beneath it
is touched: the board is assembled top down from live rows, so the stories of a deleted
feature simply never appear. Undo is one statement:

```sql
UPDATE feature SET deleted_at = NULL, updated_at = now() WHERE id = :id;
```

The feature comes back with every story, scenario and persona link it had, in its old
position — its rank never changed.

- **Filtering.** Entities carry Hibernate's `@SoftDelete(strategy = TIMESTAMP)`, so JPA
  queries skip deleted rows by themselves. Hand-written `JdbcClient` SQL — reordering, step
  suggestions — must say `deleted_at IS NULL` itself, and has a test that proves it does.
  The rebalance is the exception: it rewrites deleted siblings too, so a restored card
  lands between its old neighbours ([ranking](ranking.md#rebalancing)).
- **A deleted iteration** leaves its stories pointing at it; the board shows them as
  Unplanned until the iteration is restored.
- **A deleted persona** keeps its links; its dots disappear from the notes and come back
  with it.
- **Maps are really deleted**, behind a confirmation dialog, and cascade as above.
- **Nothing purges deleted rows yet.** At hobby scale they cost nothing.

## Personas

```sql
persona (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  map_id      UUID NOT NULL REFERENCES map ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT,
  colour      TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
)

story_persona (
  story_id   UUID NOT NULL REFERENCES story ON DELETE CASCADE,
  persona_id UUID NOT NULL REFERENCES persona ON DELETE CASCADE,
  PRIMARY KEY (story_id, persona_id)
)
```

Who a story is for. A story can serve several personas, so the link is a join table rather
than a column — and not an array of ids, which the database could not check against
`persona`. A second index on `story_persona (persona_id)` makes filtering the board by
persona an index lookup; the primary key already covers the other direction.

## Scenarios

```sql
scenario (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  story_id  UUID NOT NULL REFERENCES story ON DELETE CASCADE,
  position  SMALLINT NOT NULL,
  name      TEXT NOT NULL
)

scenario_step (
  scenario_id UUID NOT NULL REFERENCES scenario ON DELETE CASCADE,
  position    SMALLINT NOT NULL,
  keyword     TEXT NOT NULL CHECK (keyword IN ('GIVEN', 'WHEN', 'THEN', 'AND', 'BUT')),
  kind        TEXT NOT NULL CHECK (kind IN ('GIVEN', 'WHEN', 'THEN')),
  text        TEXT NOT NULL,
  PRIMARY KEY (scenario_id, position)
)
```

Acceptance scenarios in Gherkin, edited in the story's flashcard
([#66](https://github.com/vgt3j4d4/meridian/issues/66)).

**A plain integer `position`, not a `rank`.** A story's scenarios are saved as a set: the
flashcard sends all of them, and the service replaces the old set in one transaction. No
step is ever moved on its own, so there is no single-row write for fractional indexing to
protect, and a story has a few dozen steps at most. Fractional indexing earns its
complexity only where one row moves while its siblings stay put.

**`keyword` is what the user picked; `kind` is what it means.** And and But continue the
step above them, so they take its kind: an And under a Given is a Given. The service
computes `kind` on every save — it is rewriting the whole scenario anyway — and rejects a
scenario whose first step is And or But (422). Storing it turns step suggestions into a
filter instead of a window function over each scenario.

**Steps are copied text.** Picking a suggestion copies its words; there is no shared step
table, and two scenarios with the same step hold two rows. Editing one never changes
another. Suggestions group by text
([#67](https://github.com/vgt3j4d4/meridian/issues/67)):

```sql
SELECT st.text, count(*) AS uses
FROM scenario_step st
JOIN scenario sc ON sc.id = st.scenario_id
JOIN story s     ON s.id = sc.story_id   AND s.deleted_at IS NULL
JOIN feature f   ON f.id = s.feature_id  AND f.deleted_at IS NULL
JOIN epic e      ON e.id = f.epic_id     AND e.deleted_at IS NULL
WHERE e.map_id = :mapId
  AND st.kind = :kind
  AND st.text ILIKE '%' || :q || '%'      -- :q has % and _ escaped before binding
GROUP BY st.text
ORDER BY uses DESC, st.text
LIMIT :limit;
```

A map holds hundreds of steps, not millions, so this scans one map's rows and needs no text
index. `pg_trgm` is the escape hatch if that ever changes.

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

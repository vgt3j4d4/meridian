# 0014 — Deleting marks a row; undo clears the mark

**Status:** Accepted · 2026-12-14 · Extends [0011](0011-jpa-for-crud-jdbcclient-for-ranking.md)

## Context

Every action on the board can be undone and redone
([#64](https://github.com/vgt3j4d4/meridian/issues/64)). Most actions have a cheap inverse:
a move's inverse is a move back, a rename's is a rename back.

Delete is the exception. Deleting a feature removes its stories, their scenarios and their
persona links, all by `ON DELETE CASCADE`. The inverse has to put every one of those back,
with the same ids, in the same positions.

Undo also changes how delete should behave. With undo available, a confirmation dialog is
friction that protects against nothing; the usual pattern is to delete at once and offer
Undo.

## Decision

- **`epic`, `feature`, `story`, `persona` and `iteration` get `deleted_at TIMESTAMPTZ`**,
  NULL while the row is live.
- **Deleting sets it on one row.** Nothing beneath is touched. The board is assembled top
  down from live rows, so the children of a deleted parent never appear.
- **Restoring clears it** — `UPDATE … SET deleted_at = NULL WHERE id = :id`. The subtree
  comes back exactly as it was, in its old position, because nothing in it changed.
- **Hibernate does the filtering.** Entities carry `@SoftDelete(strategy = TIMESTAMP)`:
  `delete()` becomes that `UPDATE`, and every JPA query skips deleted rows. Restore is a
  `JdbcClient` statement, because Hibernate will not load a soft-deleted entity.
- **No confirmation dialog on the board.** Delete is immediate, and a message offers Undo.
- **Maps are the exception.** Deleting a map is a real `DELETE`, cascaded by the database,
  behind a confirmation dialog. Scenarios and steps are not marked either: a story's
  scenarios are replaced as a set whenever it is saved.

## Alternatives rejected

**Recreate the subtree from the browser.** The board store holds what was deleted, so undo
could post it back with its original ids. Rejected: it needs a bulk endpoint that accepts
ids, ranks, scenarios and persona links; the store would have to keep scenarios it otherwise
never loads; and the server would accept ranks from the client, which the API deliberately
never does ([api.md](../api.md#reordering)).

**Archive tables.** Move deleted rows to `*_deleted` tables, so live tables need no filter.
Rejected because undo becomes a copy back across several tables in foreign-key order — the
same reconstruction, inside the database.

**An event log.** Record every change, and undo by inverting it. That is a versioning
system, and versions are their own milestone, built from snapshots (M9). Far more than undo
needs.

## Consequences

**Good.** Undoing any delete is one `UPDATE`. It cannot half-succeed, and the client needs
nothing but the id. A "recently deleted" view, for undoing after a reload, becomes a query
rather than a feature.

**Bad.** Every read has to skip deleted rows. JPA does it automatically; the hand-written
SQL — ranking and step suggestions — does not, and must say `deleted_at IS NULL` itself.
That is easy to forget, so every such query gets a test with a deleted row in it.

**Also bad.** Deleted rows accumulate. At hobby scale they cost nothing, and nothing purges
them yet; a scheduled purge of rows deleted more than 30 days ago is the obvious addition if
they ever matter.

**Watch for this.** A deleted card keeps its rank. If a new card is created in the same gap
in the meantime, it can receive the identical key, and after a restore the two tie — which
the schema already tolerates, breaking ties by id. Rebalancing must rewrite deleted siblings
as well, or a restored card would land wherever its stale key happens to fall.

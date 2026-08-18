# 0002 — Fractional indexing over integer positions

**Status:** Accepted · 2026-08-18

## Context

A story map is a set of ordered lists, and reordering by drag is the primary interaction.
The order has to persist, cheaply, while more than one person may be dragging.

The obvious schema gives each card a `position INT`. Moving a card to a new position means
renumbering every sibling after the insertion point: one drag, N writes, inside a
transaction that locks the sibling set. On a board with a few hundred stories that is slow
enough to feel.

It is also wrong under concurrency. Two clients renumber from their own snapshots, both
commits succeed, and the resulting order matches neither user's intent — with no conflict
raised, because every individual write was valid.

## Decision

Ranks are strings ordered lexicographically. Moving a card generates a key that sorts
strictly between its two new neighbours. Between any two distinct strings there is always
another string, so there is no adjacent pair to run out of room between.

A reorder writes exactly one row and takes no lock on the list.

The server computes the rank; the client sends only its intent
(`{ beforeId, afterId, parentId }`). A client-computed key would be computed from a
snapshot that may already be stale.

Full mechanics, including rebalancing, are in [`../ranking.md`](../ranking.md).

## Alternatives rejected

**Integer positions with renumbering.** Correct, simple, and O(N) writes per drag with a
lock on the list. The concurrency failure is silent, which is worse than the performance.

**Gapped integers (100, 200, 300).** Delays the problem rather than solving it. Repeated
inserts into one gap exhaust the space — `150`, `125`, `112`, `106`, `103`, `101` — and the
renumber returns, later and less predictably.

**A linked list (`prev_id` / `next_id`).** A move writes three rows and reading a list in
order is a recursive CTE instead of an index scan. One broken pointer corrupts the whole
list with no way to detect it from a single row.

**A CRDT sequence.** Genuinely solves concurrent ordering, and brings a coordination
protocol, tombstones, and a garbage-collection problem. Vastly out of proportion to a tool
where two people editing the same list simultaneously is rare and the cost of a rare tie
is one drag to fix it.

## Consequences

**Good.** One row per reorder, no locks, no coordination between clients. Cross-parent
moves are the same single write. The ordering query is a plain index scan on
`(parent_id, rank)`.

**Bad.** Keys grow without bound under repeated inserts into the same gap — roughly one
character per insert — and long keys degrade index performance. This requires a background
rebalancer ([#25](https://github.com/vgt3j4d4/meridian/issues/25)) that rewrites a sibling
set's keys without changing visible order. That is real complexity that the integer schema
does not have.

**Also bad.** Ranks are opaque. `"a0VkW"` tells a human nothing, and debugging an ordering
problem means reading a sorted list rather than eyeballing a column. Worth it, but it is a
real cost.

**Accepted weakness.** Two clients dropping into the same gap converge on *an* order, not
necessarily the order either intended. That is a deliberate trade against locking every
list.

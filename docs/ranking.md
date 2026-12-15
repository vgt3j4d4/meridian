# Ranking — how cards stay in order

The centre of gravity of this project. Everything else on the board is CRUD; this is the
part with a real problem in it.

## The problem

A story map is a set of ordered lists. Dragging a card from position 12 to position 3 has
to persist that new order, and it has to do so while other people are dragging other
cards in the same list.

### Why integer positions fail

Give every card a `position INT` and the move looks trivial — until you write it down:

```
before:  A(1) B(2) C(3) D(4) … Z(26)
move Z between B and C
after:   A(1) B(2) Z(3) C(4) D(5) … Y(26)
```

Every card after the insertion point shifts. One drag, twenty-four writes, inside a
transaction that locks the sibling set. On a board with a few hundred stories this is slow
in a way the user can feel.

It also breaks under concurrency. Two clients each renumber from their own snapshot,
both commits succeed, and the resulting order matches neither user's intent — with no
conflict raised, because every individual write was valid.

### Why gapped integers only delay it

Numbering by 100s (`100, 200, 300`) buys room for inserts without renumbering. Then
someone drags repeatedly into the same gap: `150`, `125`, `112`, `106`, `103`, `101`, and
at the seventh insert there is no integer between 100 and 101. The renumber comes back,
just later and less predictably.

## The approach: fractional indexing

Ranks are **strings, ordered lexicographically**. Between any two distinct strings there
is always another string — there is no "adjacent" pair to run out of room between.

```
A: "a0"   B: "a1"   C: "a2"

move C between A and B  →  rank "a0V"     "a0" < "a0V" < "a1"
```

One row written. No sibling touched. No lock on the list.

```sql
SELECT * FROM story WHERE feature_id = $1 ORDER BY rank;
```

The index on `(feature_id, rank)` serves that query directly.

### Concurrency

Two clients dropping into the same gap generate different keys — the algorithm is seeded
with a jitter so identical inputs do not produce identical outputs. Both writes succeed,
both cards land in the gap, and the two clients converge on the same final order once each
refetches. Neither loses their edit.

That is a weaker guarantee than a total order agreed in advance, and it is the right one
here: the cost of a rare "these two cards ended up in an order neither of us picked"
is a drag to fix it, and the cost of the alternative is a lock on every list.

**The server computes the rank, never the client** ([#26](https://github.com/vgt3j4d4/meridian/issues/26)).
The client sends `{ beforeId, afterId, parentId }` — its *intent* — and the server resolves
that against current state. A client that computed its own key would be computing it from a
snapshot that may already be stale.

## What breaks: unbounded key growth

Insert repeatedly into the same gap and keys get longer every time:

```
"a0"  "a0V"  "a0Vk"  "a0VkW"  "a0VkWn"  …
```

Each insert between two adjacent keys appends roughly a character. A thousand inserts at
the same position produces keys hundreds of bytes long, and index performance degrades
with them.

This is not hypothetical — it is what a user does when they repeatedly drop new stories at
the top of a list.

### Rebalancing

[#25](https://github.com/vgt3j4d4/meridian/issues/25) handles it. When any key in a sibling
set exceeds a length threshold, that set is rewritten with evenly spaced short keys, in a
background job, in one transaction.

The invariant: **rebalancing never changes visible order.** It rewrites the keys, not the
sequence. A user watching the board sees nothing happen.

Deleted siblings are rewritten with the rest. A deleted card keeps its rank so that undo
can put it back between the same neighbours
([ADR 0014](decisions/0014-soft-delete-for-undo.md)); a rebalance that skipped it would
leave its old key pointing anywhere in the new sequence.

It is deliberately a background job rather than part of the reorder request. Rebalancing
touches every sibling — exactly the write amplification fractional indexing exists to
avoid — so it must never sit in the path of a drag. It runs rarely, when a threshold is
crossed, not on a schedule.

## Testing

The property that matters is an invariant, not an example, so the tests are
property-based, written with jqwik:

- For any `a < b`, `a < generateKeyBetween(a, b) < b`
- Boundaries: `generateKeyBetween(null, b)` prepends, `generateKeyBetween(a, null)` appends,
  `generateKeyBetween(null, null)` is the first key in an empty list
- 1,000 sequential inserts at the same position, asserting order holds throughout and
  rebalancing keeps it
- Concurrent reorders of one list, asserting convergence rather than any particular winner

## Prior art

This is not invented here. Figma's multiplayer editor and Jira's LexoRank use the same
technique, and the base-62 encoding here follows the `fractional-indexing` approach
described by David Greenspan. The algorithm is well-trodden; implementing it directly
rather than pulling the dependency is a deliberate choice, because the whole point of the
exercise is understanding it.

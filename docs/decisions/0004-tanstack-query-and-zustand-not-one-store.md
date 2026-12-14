# 0004 — TanStack Query and Zustand, not one store

**Status:** Superseded by [0010](0010-ngrx-signalstore-for-board-state.md) · 2026-12-14 (accepted 2026-08-18)

## Context

The board holds two kinds of state that look alike in a component and behave nothing alike
underneath.

**Server state** is owned by PostgreSQL. Maps, epics, features, stories, ranks. The browser
holds a *copy*, and that copy can go stale because someone else can change the original. It
needs caching, request deduplication, background revalidation, and explicit loading and
error states.

**Client state** is owned by this browser tab. Which card is selected, whether a dialog is
open, what the undo stack holds, what is mid-drag. Nobody else can observe it and it cannot
go stale.

The default instinct is one store for everything — a single Redux or Zustand store holding
both.

## Decision

Two tools, split by ownership.

- **TanStack Query** for everything the server owns. It is a cache with a staleness policy:
  dedupes concurrent requests for a key, revalidates in the background, and makes loading
  and error first-class rather than booleans someone forgot to set.
- **Zustand, with Immer** for everything only this tab knows. Small, unopinionated, no
  provider ceremony. Immer's `produceWithPatches` gives the undo stack its patch and inverse
  patch for free.

Optimistic drag updates use TanStack Query's `onMutate` / `onError` / `onSettled`: snapshot
the cache, apply the move, restore the snapshot on failure, refetch on settle.

## Alternatives rejected

**One store for both (Redux Toolkit, or Zustand alone).** Putting server data in a client
store means hand-writing cache invalidation, refetch-on-focus, request dedup and stale-time
policy. That is TanStack Query reimplemented, worse, in application code. RTK Query exists
precisely because the Redux team reached the same conclusion.

**Redux Toolkit + RTK Query.** A genuinely good pairing and the most common thing on job
postings, which is the only real argument for it here. Rejected because the client-state
half of this app is small — selection, dialogs, an undo stack — and RTK's slice-and-action
ceremony would exceed the state it manages. Choosing a heavier tool to look employable is
the reasoning this project is supposed to avoid.

**TanStack Query alone, client state in `useState` / context.** Viable, and it was close.
Rejected because the undo stack has to be reachable from keyboard handlers, the drag layer
and the card components at once, and threading that through context is exactly the prop
drilling a store removes.

## Consequences

**Good.** Each tool does the job it was built for. Cache behaviour is configuration rather
than code. The undo stack is patch-based and cheap. Server data has one source of truth and
the store cannot drift from it, because the store does not hold it.

**Bad.** Two state libraries to learn, and a boundary question on every new piece of state:
who owns this? Getting it wrong — server data in Zustand — reintroduces exactly the problem
this decision avoids, and it will not be obvious until something goes stale.

**Rule of thumb** when the answer is unclear: if another user could change it, it is server
state.

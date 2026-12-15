# 0010 — NgRx SignalStore for board state

**Status:** Accepted · 2026-12-14 · Supersedes [0004](0004-tanstack-query-and-zustand-not-one-store.md)

## Context

[0004](0004-tanstack-query-and-zustand-not-one-store.md) split client-side state by owner —
server state in TanStack Query, tab-only state in Zustand — and that split is still the
right way to think about it. The question is what holds each half in Angular.

What the board actually needs:

- **One aggregate.** The board screen is a map and everything under it, loaded in one
  request. It is not a screen composed of many independent queries.
- **Many small optimistic edits.** Moves, renames, creates and deletes, each applied before
  the server answers and rolled back if it refuses.
- **Synchronous reads from several places.** Keyboard handlers, the drag layer and the cards
  all need the current order of a list, now, to compute a move's neighbours.

Stated plainly: NgRx is what Angular teams use and ask for, and that is part of why this
project changed stacks ([0007](0007-angular-and-spring-boot.md)). It is not a reason for this
decision — 0004 rejected Redux Toolkit on exactly that reasoning — so what follows has to
stand without it.

## Decision

A `BoardStore`, built with NgRx SignalStore, holds the open board.

- **Normalised** with `withEntities`: one collection each for epics, features, stories,
  roles and iterations. A move updates one entity, and only the cards that read it
  re-render.
- **Mutated only through its methods.** Each one snapshots the entities it touches, patches
  the state, calls the API, restores the snapshot on error, and reloads on settle.
- **An explicit staleness policy**, because nothing provides one for free: reload after a
  burst of mutations settles, when the tab regains focus, and when the user navigates back
  to the board.

Single reads with nothing to coordinate — the map list, the current user, share settings —
call the generated client directly from the component. Tab-only state lives in component
signals; the undo stack is a small signal service whose entries are inverse commands that
call `BoardStore`'s own methods.

## Alternatives rejected

**TanStack Query's Angular adapter.** The 0004 choice, carried over. It left experimental
status in December 2026, and this was the closest call. Its strength is a per-key cache with
deduplication and background revalidation, which pays off when a screen composes many
queries; the board is one. Optimistic updates would be `setQueryData` on one large cached
tree, so every move is a deep immutable update of the whole board where `withEntities`
updates one entity. And the Angular community around it is small next to NgRx's.

**Plain services with signals.** The idiomatic default for a small Angular app, and the
lightest option. Rejected because normalised entity updates and snapshot-and-restore would
be written by hand — roughly half of SignalStore, with fewer tests.

**Classic NgRx Store** — actions, reducers, effects. 0004's argument against Redux Toolkit
applies unchanged: the ceremony would exceed the state it manages.

## Consequences

**Good.** The board changes in exactly one place, every mutation is a named method, and every
rollback is testable without a component. Entity-level updates keep re-renders local to the
cards that changed.

**Bad.** This reverses half of 0004: server data does live in a store now, and 0004's warning
comes with it. The store has to implement its own staleness policy and gets no
deduplication, retries or background refetch unless someone writes them. If a second screen
ever needs the same server data, the answer is to revisit TanStack Query, not to grow
`BoardStore` into a cache.

**Rule of thumb**, adapted from 0004: if another user could change it, it is server state,
and server state lives in `BoardStore` or in a one-off read — never in a component signal.

## Since

*Added 2026-12-15. The decision stands; the text above is as it was accepted.*

- **Roles became personas**, several per story. The store's collections are epics,
  features, stories, personas and iterations.

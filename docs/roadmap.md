# Roadmap

Eight milestones, 58 issues. The
[GitHub milestones](https://github.com/vgt3j4d4/meridian/milestones) are the live version;
this page explains the ordering.

| # | Milestone | Issues | Ships |
|---|---|---|---|
| M1 | Foundation & deploy | 8 | An empty app, live on the internet |
| M2 | Data model & API | 11 | Schema, layering, validation, error contract, logging |
| M3 | Board UI | 9 | The whiteboard, rendering real data; selection, zoom, the map's title |
| M4 | Drag & drop & ranking | 7 | The reason this project exists, and undo |
| M5 | Auth & sharing | 4 | GitHub OAuth, multiple maps, public links |
| M6 | Story metadata | 6 | Points, personas, iteration lanes, the flashcard, Gherkin scenarios |
| M7 | Testing & polish | 10 | Test suites, Storybook, accessibility, README |
| M9 | Versions | 3 | Saved versions of a map, with preview and restore |

## Why this order

**Deploy first, before there is anything to deploy.** M1 ends with a hello-world page live
and CI green on every push. Standing up a pipeline against an empty app takes an afternoon;
doing it against a finished app takes a week, and you find out in the week you wanted to be
done.

**Contracts before features.** M2 builds nothing a user can see. It establishes the OpenAPI
contract and the client generated from it, the layering, Bean Validation, the RFC 9457
error shape and correlation-ID logging. Everything after inherits those. Retrofitting an
error contract across twenty endpoints is work that never actually gets done.

**Each feature brings its own slice.** M2 builds the core — maps, epics, features and
stories — and nothing else. A feature that arrives later owns all of itself: its migration,
its endpoints and their ownership checks, its part of the board response, of `BoardStore`,
of the dev seed and of a duplicated map, its toolbar buttons and its drag behaviour. Issues
link back to the earlier work they extend; an earlier issue does not list what later ones
will add to it.

**Render before you drag.** M3 puts real data on screen with no interaction beyond CRUD.
Building drag-and-drop against a board that cannot yet display a map means debugging two
things at once and knowing which is broken only by luck.

**M4 is the project.** Fractional indexing, rebalancing, single-row reorders, optimistic
updates with rollback, undo and redo, and keyboard-accessible dragging. If this shipped and nothing else
did, the interesting part would still be there. Everything before it is setup and
everything after it is breadth.

**Auth after the board works.** Login guarding an empty board proves nothing and slows
every manual test until it is there. M5 also brings multi-map support, which is the point
at which the tool becomes usable rather than a demo.

**M7 after M6, not woven through.** Metadata changes component shapes; writing the unit
tests and Storybook stories first means writing them twice.

**M7 is the finish line.** M1–M7 is a complete, deployed, defensible application. An
eighth milestone of AI drafting features used to follow it; it was dropped when the stack
moved to Angular and Spring Boot, and its issues are closed as not planned. See
[ADR 0008](decisions/0008-ai-features-out-of-scope.md).

**Versions come after the finish line.** M9 saves versions of a map and restores them.
Nothing before it depends on versions, so if time runs short nothing is half-built and the
finish line does not move. Waiting also makes it simpler: by then the shape of a map —
personas, scenarios — is settled, so the saved format will not need to change. It is M9,
not M8, because M8 was the AI milestone; it stays closed with its issues, and milestone
numbers are not reused.

## Definition of done

A milestone is done when it is merged to `develop`, green in CI, released to `main`,
deployed, and usable by someone who was not told how it works.

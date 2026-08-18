# Roadmap

Eight milestones, 58 issues. The
[GitHub milestones](https://github.com/vgt3j4d4/meridian/milestones) are the live version;
this page explains the ordering.

| # | Milestone | Issues | Ships |
|---|---|---|---|
| M1 | Foundation & deploy | 8 | An empty app, live on the internet |
| M2 | Data model & API | 11 | Schema, layering, validation, error contract, logging |
| M3 | Board UI | 6 | The grid, rendering real data |
| M4 | Drag & drop & ranking | 6 | The reason this project exists |
| M5 | Auth & sharing | 4 | GitHub OAuth, multiple maps, public links |
| M6 | Story metadata | 3 | Points, personas, release swimlanes |
| M7 | Testing & polish | 10 | Test suites, Storybook, accessibility, README |
| M8 | AI drafting | 10 | Draft, gap analysis, split, criteria, evals |

## Why this order

**Deploy first, before there is anything to deploy.** M1 ends with a hello-world page live
and CI green on every push. Standing up a pipeline against an empty app takes an afternoon;
doing it against a finished app takes a week, and you find out in the week you wanted to be
done.

**Contracts before features.** M2 builds nothing a user can see. It establishes the shared
zod schemas, the layering, the RFC 9457 error shape and correlation-ID logging. Everything
after inherits those. Retrofitting an error contract across twenty endpoints is work that
never actually gets done.

**Render before you drag.** M3 puts real data on screen with no interaction beyond CRUD.
Building drag-and-drop against a board that cannot yet display a map means debugging two
things at once and knowing which is broken only by luck.

**M4 is the project.** Fractional indexing, rebalancing, single-row reorders, optimistic
updates with rollback, and keyboard-accessible dragging. If this shipped and nothing else
did, the interesting part would still be there. Everything before it is setup and
everything after it is breadth.

**Auth after the board works.** Login guarding an empty board proves nothing and slows
every manual test until it is there. M5 also brings multi-map support, which is the point
at which the tool becomes usable rather than a demo.

**M7 after M6, not woven through.** Metadata changes component shapes; writing the unit
tests and Storybook stories first means writing them twice.

**M8 last, and first to cut.** The AI features sit on top of a working product. If the
timeline tightens, M1–M7 is a complete, deployed, defensible application and M8 is the
part that was not reached. That asymmetry is deliberate — nothing earlier depends on
anything in M8.

Within M8, [#56 — the eval harness](https://github.com/vgt3j4d4/meridian/issues/56) is the
one to protect. Four LLM endpoints put you level with everyone who has called an API; a
rubric-scored eval suite that fails CI on prompt regression is the part almost nobody has.
Cut a feature before cutting the evals.

## Definition of done

A milestone is done when it is merged to `develop`, green in CI, released to `main`,
deployed, and usable by someone who was not told how it works.

# Meridian

Visual user story mapping — epics, features and stories on a drag-and-drop grid.

A story map is a two-dimensional picture of a product: epics across the top, features
beneath them, stories stacked below in priority order. Meridian is that picture, in the
browser, with the cards rearrangeable by drag, keyboard, or both. HTML and CSS grid, not
canvas — so every card is a real focusable element and the whole board works with a
screen reader.

**Status: in development.** Nothing is deployed yet. See [the roadmap](docs/roadmap.md)
for what is being built and in what order.

---

## The interesting part

Dragging a card between two others has to be cheap. The naive schema gives every card an
integer `position` and renumbers all its siblings on every move — one drag, forty writes,
and two people dragging at once produce an order neither of them chose.

Meridian uses **fractional indexing**: ranks are strings ordered lexicographically, and
moving a card means generating a key that sorts strictly between its two new neighbours.
One drag, one row written, no coordination between clients.

The full explanation, including what breaks and how it is repaired, is in
[`docs/ranking.md`](docs/ranking.md).

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS v4 |
| Server state | TanStack Query |
| Client state | Zustand with Immer |
| Routing | React Router |
| Forms | React Hook Form with the zod resolver |
| Drag and drop | dnd-kit |
| API | NestJS, TypeScript |
| Persistence | PostgreSQL 17, Drizzle ORM, Drizzle Kit migrations |
| Validation | zod — the same schemas on both sides of the wire |
| Auth | GitHub OAuth, JWT |
| Errors | RFC 9457 Problem Details |
| Logging | pino with correlation IDs |
| AI service | Python 3.13, FastAPI, Pydantic v2, Claude Opus 5 |
| Testing | Vitest, Testing Library, Playwright, pytest |
| Tooling | Storybook, MSW |
| Local dev | Docker Compose |
| CI | GitHub Actions |
| Hosting | Fly.io |

## Layout

```
web/     React application
api/     NestJS service
ai/      FastAPI service for the AI features
docs/    Architecture, data model, ranking, decision records
```

## Getting started

Requires Docker, Node 22 and Python 3.13.

```bash
docker compose up -d          # PostgreSQL
npm --prefix api run start:dev
npm --prefix web run dev
```

The AI service is optional — the board works without it. Full setup is in
[`docs/development.md`](docs/development.md).

## Documentation

| Document | What it covers |
|---|---|
| [Architecture](docs/architecture.md) | The three services, request flow, state ownership |
| [Ranking](docs/ranking.md) | Fractional indexing, rebalancing, concurrency |
| [Data model](docs/data-model.md) | Tables, relationships, why the schema is shaped this way |
| [API](docs/api.md) | Endpoints, error contract, authentication |
| [Development](docs/development.md) | Local setup, running tests, conventions |
| [Roadmap](docs/roadmap.md) | Milestones and what ships when |
| [Decisions](docs/decisions/) | Architecture decision records |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE) © 2026 Gonzalo Tejada.

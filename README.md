# Meridian

[![CI](https://github.com/vgt3j4d4/meridian/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/vgt3j4d4/meridian/actions/workflows/ci.yml)

Visual user story mapping — epics, features and stories on a drag-and-drop grid.

A story map is a two-dimensional picture of a product: epics across the top, features
beneath them, stories stacked below in priority order, and iterations slicing across the
whole board. Meridian is that picture in the browser — a whiteboard of sticky notes,
rearrangeable by drag, keyboard, or both, where every change can be undone. Stories carry
the personas they serve, the iteration they ship in, and acceptance scenarios in Gherkin.
HTML and CSS grid, not canvas — so every card is a real focusable element and the whole
board works with a screen reader.

**Status: designed, not yet built.** These documents describe the planned system;
application code starts with M1, and nothing is deployed yet. See
[the roadmap](docs/roadmap.md) for what is being built and in what order.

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
| Frontend | Angular 22 — standalone components, signals, zoneless |
| UI | Angular Material (M3 theming) for controls, Tailwind CSS v4 for everything else, CSS grid for the board |
| Board state | NgRx SignalStore |
| Routing | Angular Router |
| Forms | Typed reactive forms |
| Drag and drop | Angular CDK drag-drop, plus keyboard moves |
| API | Spring Boot 4, Java 25 |
| Persistence | PostgreSQL 17, Spring Data JPA, `JdbcClient` for the ranking path, Flyway |
| Contract | OpenAPI from springdoc; the Angular client is generated from it |
| Validation | Jakarta Bean Validation |
| Auth | Spring Security, GitHub OAuth2 login |
| Errors | RFC 9457 Problem Details |
| Logging | Structured JSON logging with MDC correlation IDs |
| Testing | JUnit, Mockito, jqwik, Testcontainers, Vitest, Playwright |
| Tooling | Storybook, MSW |
| Local dev | Docker Compose |
| CI | GitHub Actions |
| Hosting | Google Cloud Run (one image, Spring Boot serving the built Angular app) and Neon for PostgreSQL — $0 at hobby traffic |

The project started on React and NestJS and moved before any code was written;
[ADR 0007](docs/decisions/0007-angular-and-spring-boot.md) says why.

## Layout

```
web/     Angular application
api/     Spring Boot service
docs/    Architecture, data model, ranking, decision records
```

Both are scaffolded and nothing more: `api/` serves a health check and build info, and `web/`
is Angular's starter page.

## Getting started

Requires Docker, JDK 25 and Node 26 (`nvm use` picks it up from `.nvmrc`).

```bash
docker compose up -d --wait   # PostgreSQL on 127.0.0.1:5442
(cd api && ./mvnw spring-boot:run)
npm --prefix web ci           # first time, and after the lockfile changes
npm --prefix web start        # http://localhost:4200
```

Full setup is in [`docs/development.md`](docs/development.md).

## Documentation

| Document | What it covers |
|---|---|
| [Architecture](docs/architecture.md) | The two tiers, request flow, state ownership |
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

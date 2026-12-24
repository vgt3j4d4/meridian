# The web app: instructions for coding agents

The Angular app: Angular 22, TypeScript 6, npm, Node 26. The root [AGENTS.md](../AGENTS.md)
applies here too, and so do the TypeScript and layering rules in
[CONTRIBUTING.md](../CONTRIBUTING.md#code-style). This file adds what is specific to the web
app. It started from the best practices `ng new --ai-config` generates.

## Dependencies

npm installs only versions at least seven days old, an install script nobody has reviewed
fails the install, and `package.json` holds ranges, not exact versions. The rules are under **Dependencies** in the
root [AGENTS.md](../AGENTS.md#rules-no-tool-checks), and how to work with them is in
[development.md](../docs/development.md#dependencies).

## TypeScript

- Let inference type what is obvious.
- `src/app/api/` is orval's output from `api/openapi.json`; regenerate it, as
  [development.md](../docs/development.md#the-api-contract) describes.

## Angular

- Standalone components only. Don't write `standalone: true`, which is the default.
- Don't set `changeDetection: ChangeDetectionStrategy.OnPush`: it is the default in Angular 22.
- Change detection is zoneless. Nothing may depend on `zone.js`.
- Selectors use the `mer` prefix (`<mer-note>`); ESLint enforces it.
- `input()`, `output()` and `model()`, not the decorators. `computed()` for derived state,
  `linkedSignal()` for state that follows several sources. `update`/`set` on signals, never
  `mutate`.
- Host bindings go in the decorator's `host` object, not `@HostBinding`/`@HostListener`.
- `inject()`, not constructor injection. Singleton services use `@Service`.
- Board state lives in `BoardStore`; tab-only state in component signals
  ([architecture](../docs/architecture.md#state-ownership-on-the-client)).
- Feature routes are lazy-loaded. The not-found and error pages are eager, so they still
  render when a chunk cannot load.
- Route params reach components as `input()`s, through `withComponentInputBinding()`. Don't
  inject `ActivatedRoute` to read them.
- Signal Forms (`@angular/forms/signals`) for new forms.

## Templates and styles

- Native control flow (`@if`, `@for`, `@switch`). `class` and `style` bindings, not
  `ngClass`/`ngStyle`. Import only the directives and pipes a template uses, never
  `CommonModule`.
- Keep logic out of templates; move it into `computed()`.
- Component styles are plain CSS
  ([ADR 0013](../docs/decisions/0013-tailwind-alongside-angular-material.md)).
- `NgOptimizedImage` for static images, except inline base64 ones.

## Accessibility

Every screen passes AXE checks and meets WCAG AA: focus management, contrast, ARIA. The
board is real DOM for this reason
([architecture](../docs/architecture.md#rendering-html-not-canvas)).

## Tests

Unit tests run on Vitest through `ng test`, with jsdom. `npm test` runs once and exits when
there is no terminal, and watches when there is one. The other commands are in the root
[AGENTS.md](../AGENTS.md#commands).

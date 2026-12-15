# 0013 — Tailwind CSS alongside Angular Material

**Status:** Accepted · 2026-12-14

## Context

The board is bespoke: a whiteboard with lanes of sticky notes, a red selection outline,
notes that tilt when dragged. Almost none of it is a Material component. The controls around
it — buttons, menus, the story dialog, dropdowns, the step autocomplete — are exactly what
Angular Material is for, and their focus handling and keyboard support are the reason to use
it.

The stack said "Angular Material and SCSS". That leaves the board, which is most of the CSS
in the app, as hand-written classes on top of a hand-written scale of spacing, type sizes,
radii and shadows. Tailwind ships that scale, and its utilities compose it in the template
(`mt-6 rounded-lg shadow-sm`), which is how the author wants to work.

Two constraints shape how the two fit together. Material's M3 theme is a Sass mixin. Tailwind
v4 is a CSS build tool of its own and is not designed to run on Sass output.

## Decision

- **Material draws the controls; Tailwind does everything else** — layout, the board, the
  notes.
- **One colour source.** Tailwind's `@theme` defines colour *roles* — surface, ink, epic,
  feature, story, selection — as variables that point at Material's `--mat-sys-*` tokens or
  our own. Templates use roles (`bg-surface`), never palette names (`bg-white`), so dark mode
  is a change of variables, not of classes. Every other Tailwind default — spacing, sizes,
  type scale, radii, shadows — stays as shipped.
- **Two entry stylesheets.** `theme.scss` holds Material's theme and nothing else; it is the
  only Sass in the project. `tailwind.css` holds `@import "tailwindcss"` and `@theme`.
  Component styles are plain CSS.
- **Tailwind never restyles Material's internals.** Material is adjusted through its own
  theming API (the `mat.*-overrides` mixins).
- **Repetition becomes a component.** A class list that keeps recurring becomes an Angular
  component (a note is `<mer-note>`), not a CSS class. The few true one-liners become
  `@utility` classes. `@apply` in a component stylesheet needs `@reference` to
  `tailwind.css` first, and is the last resort.

## Alternatives rejected

**SCSS only, as planned.** Works, and is one styling system instead of two. Rejected because
the board would need a small design system's worth of variables and classes written by hand,
and Tailwind's defaults already are that.

**Tailwind only, no Material.** One system, full control. Rejected because accessible menus,
dialogs, selects and autocompletes — focus trapping, ARIA, keyboard behaviour — are the hard
part of a component library, and rebuilding them is not what this project is about. The CDK
alone gives the behaviour without the look, which means drawing every control ourselves.

**Tailwind v3.** It ran as a PostCSS plugin and sat more comfortably next to Sass. Rejected
because it means starting a new project on the previous major version.

## Consequences

**Good.** The board's styling is in its templates and reads at a glance. One set of colour
roles drives both the Material controls and the board, in both themes.

**Bad.** Two styling systems, and a reader has to know which owns what. The rule is short —
Material draws controls, Tailwind does the rest — but it will need defending in review. Long
class lists in templates, kept in check by extracting components.

**Watch for this.** Tailwind v4 puts its reset and its utilities in cascade layers; Material's
component styles are not layered, and an unlayered style beats a layered one whatever the
specificity. A utility class on a Material component that "doesn't work" is this, not a bug.
The fix is Material's theming API, not Tailwind's `!` important modifier. The same rule is
what keeps Tailwind's reset from breaking Material, so it is the order we want.

# 0015 — A 7-day release-age window for npm installs

**Status:** Accepted · 2026-12-23

## Context

The web app's dependency tree is about 400 packages, nearly all of them build and test
tooling. Between December 2025 and October 2026 npm saw thousands of malicious packages, and
the ones that did damage were mostly legitimate packages whose maintainers' tokens were
stolen: a release published by the attacker under the real name. Those releases were usually
found and pulled within hours to a few days. An install that resolved a
version during that window ran the payload.

A lockfile protects a tree that has already been resolved. It does not protect the moment of
resolution: `ng new`, `ng add`, `npm install <pkg>`, a lockfile refresh. That is when a
fresh, compromised version gets in.

npm 11 has `min-release-age`: resolve only versions published at least N days ago.

## Decision

`web/.npmrc` sets `min-release-age=7`. Every install in `web/` resolves against the registry
as it was a week ago. An urgent security fix exempts only its own package with
`--min-release-age-exclude`, for that one command, and the pull request says so. Its new
transitive dependencies stay inside the window.

The same pull request makes three related settings explicit. The lockfile is committed, and
CI installs with `npm ci`. `strict-allow-scripts=true` makes a dependency install script that
`allowScripts` doesn't cover fail the install; without it npm 11 runs the script and prints a
notice afterwards. And `engine-strict` with `engines.npm` refuses an npm too old to know
either setting, which would otherwise ignore both without a word.

## Alternatives rejected

**The lockfile alone.** Covers repeat installs, which were never the problem. The exposure is
every resolution, and in a young project those are frequent.

**Exact pins in `package.json`.** Same as the lockfile for the resolved tree, and does
nothing for transitive dependencies, which is where most of the tree is.

**pnpm, for `minimumReleaseAge`.** pnpm had the setting first, along with a per-package
allowlist for install scripts. npm now has both, and switching package managers would
change every command in the docs for no remaining gain.

**Renovate's `minimumReleaseAge` alone.** Delays the bot's upgrade pull requests, and
nothing else: an `ng add` or a hand-run install still takes today's version. Worth having
on top when a bot is added, not instead.

## Consequences

**Good.** A compromised release has a week to be found and unpublished before this project
can install it, and the well-known incidents were found in far less.

**Bad.** Security fixes also arrive a week late unless someone notices and overrides the
window. A newly scaffolded tool may need an older version than its CLI suggests: on the day
this was adopted, `ng new` came from CLI 22.3.1 and `ng add angular-eslint` had to name
22.8.0, because the latest releases were days old.

**Watch for this.** An install that fails with `ETARGET ... with a date before` is the
window, not a missing version. And `ng add` writes exact versions, the ones its release was
built with: they can be older than the window requires, and carry advisories that later
versions fix.

# 0006 — Two-branch model: `develop` and `main`

**Status:** Accepted · 2026-08-18

## Context

Work needs somewhere to accumulate before it is live. Merging a
half-finished milestone straight onto the branch that deploys to production means either
deploying it or blocking the deploy — both bad.

"It is on the internet" and "it is ready for someone to look at" need to be
distinguishable states — this repository is public from day one.

## Decision

Two long-lived branches.

- **`main`** is production. What is on it is what is deployed. It only ever receives
  merges from `develop`, plus hotfixes.
- **`develop`** is the default branch and where work integrates. Feature branches cut from
  it and PR back into it.

A release is a pull request from `develop` into `main`, reviewed as a real change, tagged
after merge. Deploys fire from the tag, not the branch, so the running version is always
identifiable.

A hotfix branches from `main`, PRs into `main`, and is merged back down into `develop`
immediately — otherwise the next release silently reverts it.

## Alternatives rejected

**Trunk-based development on `main` alone.** Genuinely the better default for a team
shipping several times a day behind feature flags. Rejected here because the flag
infrastructure that makes it safe does not exist, this is roughly ten hours a week rather
than a full-time team, and a half-built feature would sit exposed on the production branch
for days. The thing that makes trunk-based work is continuous deployment; without it, it
is just an unprotected production branch.

**Full git-flow** — `develop`, `main`, plus `release/*`, `hotfix/*` and `feature/*`
prefixes. The release branches solve stabilising a release while new work continues. With
one developer, nothing continues during stabilisation, so those branches would be
ceremony with no function.

**A branch per environment** (`dev`, `staging`, `prod`). Three branches to keep in sync
and a standing invitation for them to diverge. Two environments do not need three
branches.

## Consequences

**Good.** `main` is always deployable and always reflects what is live.
Work in progress has somewhere to live. The release PR is a single diff of everything
about to go live, which is the last useful moment to catch something.

**Bad.** Every change is two merges instead of one, and `develop` can drift ahead of
`main` far enough that a release diff stops being reviewable. The mitigation is releasing
per milestone rather than per quarter — if the release PR is too big to read, it waited
too long.

**Revisit this** if the project ever gets feature flags and a real CD pipeline. At that
point trunk-based becomes the better answer and this record should be superseded rather
than quietly ignored.

## Since

*Added 2026-12-17. The decision stands; the text above is as it was accepted.*

- **GitHub enforces it.** Both branches are under rulesets with no bypass, the owner
  included: changes arrive only by pull request, and force pushes and deleting either
  branch are refused.
- **Each branch takes one merge method.** Feature PRs squash into `develop`, one commit
  per issue. Releases merge into `main` with a merge commit, because a squash would leave
  `main` with a commit `develop` lacks, and every later release PR would show work that
  is already live.
- **A hotfix's back-merge into `develop`** needs a merge commit too, which `develop`'s
  ruleset refuses. The rule is relaxed for that one PR and restored after. Hotfixes are
  rare enough that a standing exception would cost more than it saves.
- **CI gates both branches** (added 2026-12-23). Both rulesets require the `api` and `web`
  checks from GitHub Actions to pass before a PR merges. A branch need not be up to date
  with its base first: with one developer, that would only re-run CI after every merge.

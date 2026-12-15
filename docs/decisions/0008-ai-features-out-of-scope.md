# 0008 — The AI features are out of scope

**Status:** Accepted · 2026-12-14 · Supersedes [0003](0003-separate-service-for-ai-features.md)

## Context

M8 planned four AI features — draft a map from a brief, gap analysis, story splitting,
acceptance criteria — plus an eval harness, in a separate FastAPI service
([0003](0003-separate-service-for-ai-features.md)). It was always the last milestone and
the first to cut.

The move to Spring Boot ([0007](0007-angular-and-spring-boot.md)) removes the argument for
the separate service. 0003 rested on latency: a request handler blocked for a minute is a
handler not serving the board, holding a pooled connection. On Java 25 with virtual threads,
a blocked call costs a virtual thread rather than a platform thread, and it need not hold a
database connection if it runs outside the transaction. An in-process implementation with
Spring AI would now be viable. Keeping a Python service would need a new justification, and
the only one left is the one 0003 already rejected: Python on the CV.

So the choice is between building the AI features in-process and not building them.

## Decision

Drop M8. Its ten issues (#44–47, #53–58) are closed as not planned and the milestone is
closed. There is no `ai/` directory, no Anthropic key anywhere, and no AI rows in the API.

The board — with ranking, auth and sharing — is the whole product. M7 is the finish line.

## Alternatives rejected

**Keep the FastAPI service.** A third language and a second deployable, for features that
are not the core of the product, once the reason for the split is gone.

**Spring AI, in-process.** Viable, and the starting point if AI comes back. Rejected for
now on scope: M1–M7 is a complete, deployable project, and ten more issues push back the
point at which it is live.

**Leave M8 open as "later".** Open issues that nobody intends to work on make the roadmap
lie about what is planned. Closing them as not planned is reversible; a roadmap nobody
trusts is not.

## Consequences

**Good.** One service, one language on the server, no API key to protect, no spend cap to
build. The roadmap is 48 issues instead of 58, and all of them are on the critical path.

**Bad.** This drops the most distinctive part of the old plan. The eval harness
([#56](https://github.com/vgt3j4d4/meridian/issues/56)) was singled out as the thing almost
nobody builds, and it goes with the rest. That loss is the main reason to revisit.

**Revisit** after M7 ships. If the AI features return, it is a new record, Spring AI
in-process is the starting point, and the eval harness is built first rather than last.

## Since

*Added 2026-12-15. The decision stands; the text above is as it was accepted.*

- **58 issues again, not 48.** The board design added seven to M3, M4 and M6 (#61–#67), and
  versions became a milestone of their own, M9, with three more (#68–#70). M9 comes after
  the finish line, so M7 is still the finish line and M1–M7 is still the critical path.
  M8's number is not reused ([roadmap](../roadmap.md)).

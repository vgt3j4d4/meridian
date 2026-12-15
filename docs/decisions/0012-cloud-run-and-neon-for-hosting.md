# 0012 — Cloud Run and Neon for hosting

**Status:** Accepted · 2026-12-14

## Context

Meridian is a hobby project, and the deployed version has to cost nothing. The architecture
already fixes the shape: one container — Spring Boot serving the built Angular app — and a
PostgreSQL database ([architecture](../architecture.md#shape)).

The plan said Fly.io. Its Free plan is $5 of usage a month with a card on file, and one
always-on 1 GB machine costs about $6.70, so staying free depends on the machine stopping
when idle — and usage past $5 is billed automatically.

The JVM narrows the field. Spring Boot needs roughly 512 MB–1 GB to run comfortably, which
rules out the smallest free instances.

## Decision

- **The app runs on Google Cloud Run**, request-based billing, scaling to zero, one
  container per deploy. The monthly free tier — 2 million requests, 180,000 vCPU-seconds,
  360,000 GiB-seconds — covers a hobby project many times over, because an idle instance is
  not billed.
- **The database is Neon's free plan:** real PostgreSQL, 1 GB of storage, scales to zero
  after five minutes idle, and never bills overages — a limit stops writes rather than
  producing a charge.
- **Sessions live in the database** with Spring Session JDBC. A scaled-to-zero instance
  takes its memory with it; in-memory sessions would sign everyone out after every quiet
  spell.
- **Guard rails:** a budget alert on the billing account at $1, an Artifact Registry cleanup
  policy keeping the last few images, and deploys authenticated from GitHub Actions with
  Workload Identity Federation — no service-account key in a secret.

## Alternatives rejected

**Fly.io, as planned.** Works, and changes the least. Rejected because the $5 allowance is
tight for a JVM and overspend is billed without asking; on Cloud Run the same app sits far
inside the free tier.

**AWS Amplify.** Its $0 Basic plan is genuinely free and permanent, but it hosts frontends
and its own backend — Postgres, auth and a data API. Spring Boot cannot run there. Splitting
the app (Angular on Amplify, the API elsewhere) means two origins, CORS and cross-site
cookies, which undoes the one-deployable design.

**Oracle Cloud Always Free.** The most resources for $0 — an always-on Arm VM with no cold
starts. Rejected for the operations it brings (OS updates, TLS, backups, all by hand) and
for unreliable capacity and signups.

**Render's free tier.** 512 MB is tight for the JVM, a sleeping service takes about a minute
to wake, and its free database is deleted after 30 days.

**Supabase for the database.** Free projects pause after a week without activity, which a
hobby project will hit.

## Consequences

**Good.** $0 at hobby traffic, with the database unable to bill at all. The design does not
change: one image, one origin, session cookies. Cloud Run takes the same container any other
host would, so leaving it is a redeploy, not a rewrite.

**Bad.** Cold starts. The first request after a quiet spell waits for the JVM to start — a
few seconds — and possibly for Neon to wake. Java 25's ahead-of-time cache and Spring Boot's
startup optimisations are the mitigation, measured in
[#6](https://github.com/vgt3j4d4/meridian/issues/6). A minimum instance would remove it, and
would cost money every hour, so it is not used.

**Also bad.** Google Cloud needs a card on the billing account, and spending cannot be
hard-capped — only alerted on. Two providers instead of one, with a few milliseconds between
them; both are placed in the same region to keep that small.

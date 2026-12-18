# Security

Meridian signs people in with GitHub and stores their story maps, so a security problem in
it is a problem for them. Reports are welcome.

## Reporting a vulnerability

Report it privately, through GitHub: on the repository's **Security** tab, choose
**Report a vulnerability**. Please do not open a public issue, pull request or discussion —
that publishes the problem before there is a fix.

Say what you found, how to reproduce it, and what someone could do with it.

## What to expect

This is a personal project with one maintainer, so there is no formal response time. A
report is acknowledged, fixed in a release to `main`, and published as a GitHub security
advisory once the fix is live — with credit to you, if you want it.

## Supported versions

Only what is deployed: the latest release on `main`. There are no older versions to patch.

## Scope

In scope: the code in this repository and the deployed application.

Out of scope: problems in GitHub, Google Cloud or Neon themselves — report those to them.

When testing against the deployed application, use your own account and your own maps,
and do not degrade it for anyone else: no denial-of-service or load testing. It runs on
free tiers and is not sized for either.

# The API: instructions for coding agents

The Spring Boot service: Spring Boot 4.2, Java 25, Maven through `./mvnw`. The root
[AGENTS.md](../AGENTS.md) applies here too, and so do the Java and layering rules in
[CONTRIBUTING.md](../CONTRIBUTING.md#code-style). This file adds what is specific to the API.

## Layout

- The root package is `dev.meridian`. Each feature gets a package under it, holding its own
  controller, service and repository
  ([architecture](../docs/architecture.md#packages-in-the-api)).
- Settings are `@ConfigurationProperties` records under `meridian.*`, validated with Bean
  Validation and found by `@ConfigurationPropertiesScan`. A setting with no safe default
  gets none, so a deployment that forgets it fails at startup, not at first use.
- Local defaults go in `application-dev.yml`. The `dev` profile applies unless another one is
  set, so production has to set its own.
- Migrations go in `src/main/resources/db/migration/`.

## Spring rules

- Constructor injection only, tests included: annotate the test's constructor with
  `@Autowired`, never a field.
- `open-in-view` stays off. The board loads with one query per table, assembled in the
  service, not by walking an entity graph.
- A `JdbcClient` update bypasses Hibernate's persistence context. A reorder returns its row
  from `RETURNING` and never reads the entity back in the same transaction.
- Actuator publishes `health` (up or down, no details) and `info` (the build), and nothing
  else. `ActuatorIT` fails if that changes.
- Spring Security arrives with sign-in (#30). Added on its own, it puts every endpoint behind
  a generated password.

## Tests

- `*Test` classes are unit tests. They run in `./mvnw test` and need no Docker.
- `*IT` classes boot the application against PostgreSQL 17 through Testcontainers
  (`TestcontainersConfiguration`), and run in `./mvnw verify`.
- `verify` also fails on unformatted code. Run `./mvnw spotless:apply` rather than
  formatting by hand.

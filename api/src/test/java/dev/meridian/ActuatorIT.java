package dev.meridian;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.info.BuildProperties;
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.SpringBootTest.WebEnvironment;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.client.RestTestClient;

/** Boots the whole application against a real PostgreSQL and checks what Actuator publishes. */
@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
@Import(TestcontainersConfiguration.class)
class ActuatorIT {

  private final RestTestClient client;
  private final BuildProperties build;

  @Autowired
  ActuatorIT(RestTestClient client, BuildProperties build) {
    this.client = client;
    this.build = build;
  }

  @Test
  void healthSaysUpWithoutDetails() {
    client
        .get()
        .uri("/actuator/health")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.status")
        .isEqualTo("UP")
        .jsonPath("$.components")
        .doesNotExist()
        .jsonPath("$.details")
        .doesNotExist();
  }

  @Test
  void infoGivesTheBuildVersion() {
    client
        .get()
        .uri("/actuator/info")
        .exchange()
        .expectStatus()
        .isOk()
        .expectBody()
        .jsonPath("$.build.version")
        .isEqualTo(build.getVersion());
  }

  @Test
  void noOtherActuatorEndpointIsPublished() {
    client.get().uri("/actuator/env").exchange().expectStatus().isNotFound();
  }
}

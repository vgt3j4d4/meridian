package dev.meridian;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

class MeridianPropertiesTest {

  private final ApplicationContextRunner runner =
      new ApplicationContextRunner().withUserConfiguration(PropertiesConfig.class);

  @Test
  void bindsThePublicUrl() {
    runner
        .withPropertyValues("meridian.public-url=https://meridian.example")
        .run(context ->
            assertThat(context.getBean(MeridianProperties.class).publicUrl())
                .isEqualTo(URI.create("https://meridian.example")));
  }

  @Test
  void refusesToStartWithoutThePublicUrl() {
    runner.run(context -> assertThat(context).hasFailed());
  }

  @Configuration(proxyBeanMethods = false)
  @EnableConfigurationProperties(MeridianProperties.class)
  static class PropertiesConfig {}
}

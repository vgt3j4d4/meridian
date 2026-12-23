package dev.meridian;

import jakarta.validation.constraints.NotNull;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Settings under {@code meridian.*}. Validated at startup, so a missing or malformed value stops
 * the application before it serves anything.
 *
 * @param publicUrl where users reach the app. The dev profile sets it; elsewhere nothing does, so a
 *     deployment that forgets it fails to start.
 */
@Validated
@ConfigurationProperties("meridian")
public record MeridianProperties(@NotNull URI publicUrl) {}

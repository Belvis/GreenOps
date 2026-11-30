package com.greenops.cloudsim;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class HostingLocationDetectorServiceTest {

    private final HostingLocationDetectorService detector = new HostingLocationDetectorService();

    @Test
    void shouldNotInferARegionWithoutAUrl() {
        HostingDetectionResult result = detector.detect(" ");

        assertFalse(result.detected());
        assertTrue(result.mappedZoneCode().isBlank());
        assertTrue(result.countryCode().isBlank());
    }

    @Test
    void shouldRejectPrivateDnsLocations() {
        HostingDetectionResult result = detector.detect("http://localhost");

        assertFalse(result.detected());
        assertTrue(result.ipAddress().isBlank() == false);
        assertTrue(result.mappedZoneCode().isBlank());
        assertTrue(result.countryCode().isBlank());
        assertTrue(result.detectionMethod().contains("locale") || result.detectionMethod().contains("public"));
    }

    @Test
    void shouldNeverInferARegionForAnInvalidHost() {
        HostingDetectionResult result = detector.detect("https://invalid host name%%%");

        assertFalse(result.detected());
        assertTrue(result.mappedZoneCode().isBlank());
        assertTrue(result.countryCode().isBlank());
    }

    @Test
    void shouldNotInferARegionWhenDomainDoesNotResolve() {
        HostingDetectionResult result = detector.detect("https://domain-that-does-not-exist.invalid");

        assertFalse(result.detected());
        assertTrue(result.mappedZoneCode().isBlank());
        assertTrue(result.countryCode().isBlank());
    }
}

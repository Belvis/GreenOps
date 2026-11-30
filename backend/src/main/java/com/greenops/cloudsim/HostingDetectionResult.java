package com.greenops.cloudsim;

public record HostingDetectionResult(
        String host,
        String ipAddress,
        String countryCode,
        String countryName,
        String provider,
        String mappedZoneCode,
        String detectionMethod,
        boolean detected
) {
}
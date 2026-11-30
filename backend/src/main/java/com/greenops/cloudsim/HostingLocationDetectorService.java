package com.greenops.cloudsim;

import com.fasterxml.jackson.databind.JsonNode;
import com.greenops.admin.ApiUsageTracker;
import java.net.InetAddress;
import java.net.URI;
import java.time.Duration;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class HostingLocationDetectorService {

    private final RestClient restClient;
    private ApiUsageTracker apiUsageTracker;

    public HostingLocationDetectorService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(4));
        factory.setReadTimeout(Duration.ofSeconds(5));
        this.restClient = RestClient.builder().requestFactory(factory).build();
    }

    @Autowired(required = false)
    public void setApiUsageTracker(ApiUsageTracker apiUsageTracker) {
        this.apiUsageTracker = apiUsageTracker;
    }

    public HostingDetectionResult detect(String rawUrl) {
        String host = extractHost(rawUrl);
        if (host.isBlank()) {
            return new HostingDetectionResult("", "", "", "", "", "", "Aucune URL fournie; aucune région de départ supposée", false);
        }

        String verifiedHost = host;
        try {
            InetAddress address;
            try {
                address = InetAddress.getByName(host);
            } catch (Exception apexFailure) {
                if (!host.startsWith("www.")) {
                    verifiedHost = "www." + host;
                    address = InetAddress.getByName(verifiedHost);
                } else {
                    throw apexFailure;
                }
            }
            String ipAddress = address.getHostAddress();
            if (ipAddress.isBlank()
                    || address.isLoopbackAddress()
                    || address.isLinkLocalAddress()
                    || address.isSiteLocalAddress()) {
                return new HostingDetectionResult(verifiedHost, ipAddress, "", "", "", "", "Adresse locale ou résolution sans localisation publique vérifiable", false);
            }

            VerifiedNetwork network = verifyWithRipe(ipAddress);
            if (network != null && "FR".equalsIgnoreCase(network.countryCode())) {
                String fallbackPrefix = verifiedHost.equals(host)
                        ? ""
                        : "Repli vérifié vers www. ";
                return new HostingDetectionResult(
                        verifiedHost,
                        ipAddress,
                        "FR",
                        "France",
                        network.provider(),
                        "FR",
                        fallbackPrefix + "DNS vérifié; bloc IP confirmé dans la base RIPE comme France / " + network.description(),
                        true
                );
            }

            return new HostingDetectionResult(
                    verifiedHost,
                    ipAddress,
                    "",
                    "",
                    "",
                    "",
                    "Résolution DNS vérifiée; localisation d'hébergement non confirmée dans une région référencée",
                    false
            );
        } catch (Exception ignored) {
            return new HostingDetectionResult(
                    host,
                    "",
                    "",
                    "",
                    "",
                    "",
                    "Résolution DNS impossible; aucune région de départ supposée",
                    false
            );
        }
    }

    private VerifiedNetwork verifyWithRipe(String ipAddress) {
        try {
            if (apiUsageTracker != null) {
                apiUsageTracker.recordCall(ApiUsageTracker.PROVIDER_RIPE);
            }
            JsonNode response = restClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https")
                            .host("rest.db.ripe.net")
                            .path("/search.json")
                            .queryParam("query-string", ipAddress)
                            .queryParam("flags", "no-filtering")
                            .queryParam("flags", "no-referenced")
                            .queryParam("source", "ripe")
                            .build())
                    .retrieve()
                    .body(JsonNode.class);

            if (response == null) {
                return null;
            }

            JsonNode objects = response.path("objects").path("object");
            if (!objects.isArray()) {
                return null;
            }

            for (JsonNode object : objects) {
                if (!"inetnum".equalsIgnoreCase(object.path("type").asText())) {
                    continue;
                }

                String country = "";
                String description = "";
                String netname = "";
                JsonNode attributes = object.path("attributes").path("attribute");
                if (attributes.isArray()) {
                    for (JsonNode attribute : attributes) {
                        String name = attribute.path("name").asText("").toLowerCase(Locale.ROOT);
                        String value = attribute.path("value").asText("").trim();
                        if ("country".equals(name)) {
                            country = value;
                        } else if ("descr".equals(name) && description.isBlank()) {
                            description = value;
                        } else if ("netname".equals(name) && netname.isBlank()) {
                            netname = value;
                        }
                    }
                }

                if ("FR".equalsIgnoreCase(country)
                        && (!description.isBlank() || !netname.isBlank())) {
                    String provider = !description.isBlank()
                            ? description
                            : netname;
                    return new VerifiedNetwork("FR", provider, netname);
                }
            }
        } catch (Exception ignored) {
            // Une donnée RIPE indisponible ne doit jamais devenir une déduction de pays.
        }
        return null;
    }

    private record VerifiedNetwork(String countryCode, String provider, String description) {}

    private static String extractHost(String rawUrl) {
        if (rawUrl == null || rawUrl.isBlank()) {
            return "";
        }
        String trimmed = rawUrl.trim();
        try {
            String withScheme = trimmed.matches("^[a-zA-Z][a-zA-Z0-9+.-]*://.*") ? trimmed : "https://" + trimmed;
            URI uri = URI.create(withScheme);
            if (uri.getHost() != null && !uri.getHost().isBlank()) {
                return uri.getHost().toLowerCase(Locale.ROOT);
            }
        } catch (Exception ignored) {
            // Repli manuel uniquement pour extraire un nom d'hôte syntaxiquement simple.
        }
        String noScheme = trimmed.replaceFirst("^[a-zA-Z][a-zA-Z0-9+.-]*://", "");
        int slashIdx = noScheme.indexOf('/');
        String candidate = slashIdx >= 0 ? noScheme.substring(0, slashIdx) : noScheme;
        int colonIdx = candidate.indexOf(':');
        return (colonIdx >= 0 ? candidate.substring(0, colonIdx) : candidate).toLowerCase(Locale.ROOT);
    }
}
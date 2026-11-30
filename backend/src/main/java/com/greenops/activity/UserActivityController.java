package com.greenops.activity;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenops.auth.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/activity")
public class UserActivityController {

    private final UserActivityRepository repository;
    private final ObjectMapper objectMapper;

    public UserActivityController(UserActivityRepository repository, ObjectMapper objectMapper) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    public record CreateActivityRequest(
            String id,
            @NotBlank String module,
            @NotBlank String title,
            @NotBlank String subtitle,
            @NotBlank String route,
            Boolean favorite,
            Boolean downloaded,
            JsonNode payload
    ) {}

    public record ActivityResponse(
            String id,
            String module,
            String title,
            String subtitle,
            String route,
            Instant createdAt,
            boolean isFavorite,
            boolean isDownloaded,
            Instant downloadedAt,
            JsonNode payload
    ) {}

    @GetMapping
    public List<ActivityResponse> list(@AuthenticationPrincipal User user) {
        return repository.findByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ActivityResponse create(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody CreateActivityRequest req) {
        UserActivity entity = new UserActivity();
        String id = (req.id() != null && !req.id().isBlank())
                ? req.id().trim()
                : "act-" + UUID.randomUUID();
        Instant now = Instant.now();
        boolean downloaded = Boolean.TRUE.equals(req.downloaded());

        entity.setId(id);
        entity.setUserId(user.getId());
        entity.setModule(req.module().trim());
        entity.setTitle(truncate(req.title().trim(), 500));
        entity.setSubtitle(truncate(req.subtitle().trim(), 500));
        entity.setRoute(truncate(req.route().trim(), 120));
        entity.setCreatedAt(now);
        entity.setFavorite(Boolean.TRUE.equals(req.favorite()));
        entity.setDownloaded(downloaded);
        entity.setDownloadedAt(downloaded ? now : null);
        entity.setPayloadJson(serializePayload(req.payload()));

        return toResponse(repository.save(entity));
    }

    @PatchMapping("/{id}/favorite")
    public ResponseEntity<ActivityResponse> toggleFavorite(
            @AuthenticationPrincipal User user,
            @PathVariable String id) {
        return repository.findByIdAndUserId(id, user.getId())
                .map(entity -> {
                    entity.setFavorite(!entity.isFavorite());
                    return ResponseEntity.ok(toResponse(repository.save(entity)));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/download")
    public ResponseEntity<ActivityResponse> markDownloaded(
            @AuthenticationPrincipal User user,
            @PathVariable String id) {
        return repository.findByIdAndUserId(id, user.getId())
                .map(entity -> {
                    entity.setDownloaded(true);
                    if (entity.getDownloadedAt() == null) {
                        entity.setDownloadedAt(Instant.now());
                    }
                    return ResponseEntity.ok(toResponse(repository.save(entity)));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal User user,
            @PathVariable String id) {
        var opt = repository.findByIdAndUserId(id, user.getId());
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        repository.delete(opt.get());
        return ResponseEntity.noContent().build();
    }

    private ActivityResponse toResponse(UserActivity entity) {
        return new ActivityResponse(
                entity.getId(),
                entity.getModule(),
                entity.getTitle(),
                entity.getSubtitle(),
                entity.getRoute(),
                entity.getCreatedAt(),
                entity.isFavorite(),
                entity.isDownloaded(),
                entity.getDownloadedAt(),
                deserializePayload(entity.getPayloadJson())
        );
    }

    private String serializePayload(JsonNode payload) {
        if (payload == null || payload.isNull()) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    private JsonNode deserializePayload(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readTree(json);
        } catch (JsonProcessingException e) {
            return null;
        }
    }

    private static String truncate(String value, int maxLen) {
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}

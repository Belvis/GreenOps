package com.greenops.activity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "user_activities")
public class UserActivity {

    @Id
    @Column(length = 80)
    private String id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 40)
    private String module;

    @Column(nullable = false, length = 500)
    private String title;

    @Column(nullable = false, length = 500)
    private String subtitle;

    @Column(nullable = false, length = 120)
    private String route;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "is_favorite", nullable = false)
    private boolean favorite;

    @Column(name = "is_downloaded", nullable = false)
    private boolean downloaded;

    @Column(name = "downloaded_at")
    private Instant downloadedAt;

    @Column(name = "payload_json", columnDefinition = "TEXT")
    private String payloadJson;

    public UserActivity() {}

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getModule() { return module; }
    public void setModule(String module) { this.module = module; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }
    public String getRoute() { return route; }
    public void setRoute(String route) { this.route = route; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public boolean isFavorite() { return favorite; }
    public void setFavorite(boolean favorite) { this.favorite = favorite; }
    public boolean isDownloaded() { return downloaded; }
    public void setDownloaded(boolean downloaded) { this.downloaded = downloaded; }
    public Instant getDownloadedAt() { return downloadedAt; }
    public void setDownloadedAt(Instant downloadedAt) { this.downloadedAt = downloadedAt; }
    public String getPayloadJson() { return payloadJson; }
    public void setPayloadJson(String payloadJson) { this.payloadJson = payloadJson; }
}

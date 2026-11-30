package com.greenops.monitoring;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "monitoring_alert_events")
public class MonitoringAlertEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "subscription_id", nullable = false)
    private Long subscriptionId;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false)
    private TargetType targetType;

    @Column(name = "target_id", nullable = false)
    private String targetId;

    @Column(name = "previous_score", nullable = false)
    private double previousScore;

    @Column(name = "current_score", nullable = false)
    private double currentScore;

    @Column(name = "delta_percent", nullable = false)
    private double deltaPercent;

    @Column(name = "threshold_delta", nullable = false)
    private double thresholdDelta;

    @Column(name = "grade_dropped", nullable = false)
    private boolean gradeDropped;

    @Column(name = "email_sent", nullable = false)
    private boolean emailSent;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public MonitoringAlertEvent() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getSubscriptionId() { return subscriptionId; }
    public void setSubscriptionId(Long subscriptionId) { this.subscriptionId = subscriptionId; }
    public TargetType getTargetType() { return targetType; }
    public void setTargetType(TargetType targetType) { this.targetType = targetType; }
    public String getTargetId() { return targetId; }
    public void setTargetId(String targetId) { this.targetId = targetId; }
    public double getPreviousScore() { return previousScore; }
    public void setPreviousScore(double previousScore) { this.previousScore = previousScore; }
    public double getCurrentScore() { return currentScore; }
    public void setCurrentScore(double currentScore) { this.currentScore = currentScore; }
    public double getDeltaPercent() { return deltaPercent; }
    public void setDeltaPercent(double deltaPercent) { this.deltaPercent = deltaPercent; }
    public double getThresholdDelta() { return thresholdDelta; }
    public void setThresholdDelta(double thresholdDelta) { this.thresholdDelta = thresholdDelta; }
    public boolean isGradeDropped() { return gradeDropped; }
    public void setGradeDropped(boolean gradeDropped) { this.gradeDropped = gradeDropped; }
    public boolean isEmailSent() { return emailSent; }
    public void setEmailSent(boolean emailSent) { this.emailSent = emailSent; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}

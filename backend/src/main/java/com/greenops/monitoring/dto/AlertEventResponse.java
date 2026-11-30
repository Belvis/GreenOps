package com.greenops.monitoring.dto;

import com.greenops.monitoring.MonitoringAlertEvent;
import com.greenops.monitoring.TargetType;
import java.time.Instant;

public record AlertEventResponse(
        Long id,
        Long subscriptionId,
        TargetType targetType,
        String targetId,
        double previousScore,
        double currentScore,
        double deltaPercent,
        double thresholdDelta,
        boolean gradeDropped,
        boolean emailSent,
        Instant createdAt
) {
    public static AlertEventResponse from(MonitoringAlertEvent event) {
        return new AlertEventResponse(
                event.getId(),
                event.getSubscriptionId(),
                event.getTargetType(),
                event.getTargetId(),
                event.getPreviousScore(),
                event.getCurrentScore(),
                event.getDeltaPercent(),
                event.getThresholdDelta(),
                event.isGradeDropped(),
                event.isEmailSent(),
                event.getCreatedAt()
        );
    }
}

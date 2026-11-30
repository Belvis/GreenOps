package com.greenops.monitoring;

import com.greenops.auth.User;
import com.greenops.monitoring.dto.AlertEventResponse;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/monitoring/alerts")
public class MonitoringAlertController {

    private final MonitoringAlertEventRepository alertEventRepository;

    public MonitoringAlertController(MonitoringAlertEventRepository alertEventRepository) {
        this.alertEventRepository = alertEventRepository;
    }

    @GetMapping("/recent")
    public List<AlertEventResponse> recent(@AuthenticationPrincipal User user) {
        return alertEventRepository.findTop5ByUserIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(AlertEventResponse::from)
                .toList();
    }
}

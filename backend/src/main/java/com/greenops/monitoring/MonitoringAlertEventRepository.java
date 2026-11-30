package com.greenops.monitoring;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MonitoringAlertEventRepository extends JpaRepository<MonitoringAlertEvent, Long> {
    List<MonitoringAlertEvent> findTop5ByUserIdOrderByCreatedAtDesc(Long userId);
}

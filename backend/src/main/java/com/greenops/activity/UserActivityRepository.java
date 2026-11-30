package com.greenops.activity;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserActivityRepository extends JpaRepository<UserActivity, String> {
    List<UserActivity> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<UserActivity> findByIdAndUserId(String id, Long userId);
}

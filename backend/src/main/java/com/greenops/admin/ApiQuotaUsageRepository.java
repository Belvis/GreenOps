package com.greenops.admin;

import java.time.LocalDate;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ApiQuotaUsageRepository extends JpaRepository<ApiQuotaUsage, Long> {
    Optional<ApiQuotaUsage> findByProviderAndUsageDate(String provider, LocalDate usageDate);
}

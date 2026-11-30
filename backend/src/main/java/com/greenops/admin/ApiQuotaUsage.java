package com.greenops.admin;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity
@Table(
        name = "api_quota_usage",
        uniqueConstraints = @UniqueConstraint(columnNames = {"provider", "usage_date"})
)
public class ApiQuotaUsage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 100)
    private String provider;

    @Column(name = "usage_date", nullable = false)
    private LocalDate usageDate;

    @Column(name = "used_count", nullable = false)
    private int usedCount;

    public ApiQuotaUsage() {}

    public ApiQuotaUsage(String provider, LocalDate usageDate, int usedCount) {
        this.provider = provider;
        this.usageDate = usageDate;
        this.usedCount = usedCount;
    }

    public Long getId() { return id; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public LocalDate getUsageDate() { return usageDate; }
    public void setUsageDate(LocalDate usageDate) { this.usageDate = usageDate; }
    public int getUsedCount() { return usedCount; }
    public void setUsedCount(int usedCount) { this.usedCount = usedCount; }
}

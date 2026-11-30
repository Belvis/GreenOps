package com.greenops.admin;

import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class ApiUsageTracker {

    public static final String PROVIDER_PAGESPEED = "Google PageSpeed Insights";
    public static final String PROVIDER_GIT = "GitHub / GitLab API";
    public static final String PROVIDER_ELECTRICITY_MAPS = "Electricity Maps API";
    public static final String PROVIDER_RIPE = "RIPE Database (IP/Hébergement)";

    private static final Map<String, Integer> DAILY_LIMITS = Map.of(
            PROVIDER_PAGESPEED, 25000,
            PROVIDER_GIT, 5000,
            PROVIDER_ELECTRICITY_MAPS, 5000,
            PROVIDER_RIPE, 10000
    );

    private final ApiQuotaUsageRepository quotaRepository;
    private final AtomicReference<LocalDate> currentDate = new AtomicReference<>(LocalDate.now());
    private final Map<String, AtomicInteger> memoryCounters = new ConcurrentHashMap<>();

    public ApiUsageTracker() {
        this(null);
    }

    @Autowired
    public ApiUsageTracker(ApiQuotaUsageRepository quotaRepository) {
        this.quotaRepository = quotaRepository;
        DAILY_LIMITS.keySet().forEach(k -> memoryCounters.put(k, new AtomicInteger(0)));
    }

    @Transactional
    public synchronized void recordCall(String provider) {
        LocalDate today = LocalDate.now();
        if (quotaRepository != null) {
            ApiQuotaUsage entry = quotaRepository.findByProviderAndUsageDate(provider, today)
                    .orElseGet(() -> new ApiQuotaUsage(provider, today, 0));
            entry.setUsedCount(entry.getUsedCount() + 1);
            quotaRepository.save(entry);
            return;
        }
        resetMemoryIfNewDay(today);
        memoryCounters.computeIfAbsent(provider, k -> new AtomicInteger(0)).incrementAndGet();
    }

    @Transactional(readOnly = true)
    public int getUsedToday(String provider) {
        LocalDate today = LocalDate.now();
        if (quotaRepository != null) {
            return quotaRepository.findByProviderAndUsageDate(provider, today)
                    .map(ApiQuotaUsage::getUsedCount)
                    .orElse(0);
        }
        resetMemoryIfNewDay(today);
        AtomicInteger counter = memoryCounters.get(provider);
        return counter != null ? counter.get() : 0;
    }

    public int getDailyLimit(String provider) {
        return DAILY_LIMITS.getOrDefault(provider, 10000);
    }

    private void resetMemoryIfNewDay(LocalDate today) {
        LocalDate prev = currentDate.get();
        if (!today.equals(prev) && currentDate.compareAndSet(prev, today)) {
            memoryCounters.values().forEach(c -> c.set(0));
        }
    }
}

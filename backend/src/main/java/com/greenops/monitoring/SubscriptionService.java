package com.greenops.monitoring;

import com.greenops.auth.ApiException;
import com.greenops.monitoring.dto.*;
import java.net.URI;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.support.CronExpression;
import org.springframework.stereotype.Service;

@Service
public class SubscriptionService {

    private final MonitoringSubscriptionRepository repository;

    public SubscriptionService(MonitoringSubscriptionRepository repository) {
        this.repository = repository;
    }

    public List<SubscriptionResponse> list(Long userId) {
        return repository.findByUserId(userId).stream().map(SubscriptionResponse::from).toList();
    }

    public SubscriptionResponse create(Long userId, SubscriptionRequest req) {
        String normalizedTarget = req.targetId().trim();
        validateTarget(req.targetType(), normalizedTarget);
        if (repository.existsByUserIdAndTargetTypeAndTargetId(userId, req.targetType(), normalizedTarget)) {
            throw new ApiException(HttpStatus.CONFLICT, "Cette ressource est déjà suivie.");
        }
        MonitoringSubscription sub = new MonitoringSubscription();
        sub.setUserId(userId);
        sub.setTargetType(req.targetType());
        sub.setTargetId(normalizedTarget);
        if (req.frequencyCron() != null && !req.frequencyCron().isBlank()) {
            checkCron(req.frequencyCron());
            sub.setFrequencyCron(req.frequencyCron());
        }
        if (req.thresholdDelta() != null) {
            sub.setThresholdDelta(req.thresholdDelta());
        }
        return SubscriptionResponse.from(repository.save(sub));
    }

    private void validateTarget(TargetType targetType, String targetId) {
        if (targetType == TargetType.WEB) {
            try {
                URI uri = URI.create(targetId);
                String scheme = uri.getScheme();
                if (scheme == null || (!scheme.equalsIgnoreCase("http") && !scheme.equalsIgnoreCase("https"))
                        || uri.getHost() == null || uri.getHost().isBlank()) {
                    throw new ApiException(HttpStatus.BAD_REQUEST,
                            "URL invalide : utilisez une adresse commençant par http:// ou https://");
                }
            } catch (IllegalArgumentException e) {
                throw new ApiException(HttpStatus.BAD_REQUEST,
                        "URL invalide : utilisez une adresse commençant par http:// ou https://");
            }
        }
    }

    public SubscriptionResponse update(Long userId, Long id, SubscriptionUpdateRequest req) {
        MonitoringSubscription sub = find(userId, id);
        if (req.active() != null) sub.setActive(req.active());
        if (req.thresholdDelta() != null) sub.setThresholdDelta(req.thresholdDelta());
        if (req.frequencyCron() != null) {
            checkCron(req.frequencyCron());
            sub.setFrequencyCron(req.frequencyCron());
        }
        return SubscriptionResponse.from(repository.save(sub));
    }

    public void delete(Long userId, Long id) {
        repository.delete(find(userId, id));
    }

    private MonitoringSubscription find(Long userId, Long id) {
        return repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Abonnement introuvable"));
    }

    private void checkCron(String cron) {
        if (!CronExpression.isValidExpression(cron)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Expression cron invalide : " + cron);
        }
    }
}

package com.greenops.monitoring;

import com.greenops.auth.ApiException;
import com.greenops.auth.User;
import com.greenops.auth.dto.MessageResponse;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final EmailNotificationService emailService;
    private final MonitoringSubscriptionRepository subscriptionRepository;

    public NotificationController(
            EmailNotificationService emailService,
            MonitoringSubscriptionRepository subscriptionRepository) {
        this.emailService = emailService;
        this.subscriptionRepository = subscriptionRepository;
    }

    @PostMapping("/test-email")
    public MessageResponse testEmail(@AuthenticationPrincipal User user) {
        List<MonitoringSubscription> subscriptions = subscriptionRepository.findByUserId(user.getId());
        if (subscriptions.isEmpty()) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Aucune ressource suivie : ajoutez d'abord un site web ou un dépôt Git à surveiller avant d'envoyer un email de test."
            );
        }
        if (subscriptions.stream().noneMatch(MonitoringSubscription::isActive)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Aucune alerte active : activez au moins une ressource suivie avant d'envoyer un email de test."
            );
        }

        String recipient = user.getEmail() == null ? "" : user.getEmail().trim().toLowerCase();
        if (recipient.isBlank()
                || recipient.endsWith(".local")
                || recipient.endsWith(".invalid")
                || recipient.contains("@example.")) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Adresse email fictive ou invalide : utilisez une adresse réelle pour recevoir le test"
            );
        }
        emailService.sendTestEmail(user.getEmail());
        return new MessageResponse("Email de test envoyé à " + user.getEmail());
    }
}

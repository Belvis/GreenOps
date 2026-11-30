package com.greenops.monitoring;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.greenops.auth.ApiException;
import com.greenops.auth.User;
import com.greenops.auth.dto.MessageResponse;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class NotificationControllerTest {

    @Mock EmailNotificationService emailService;
    @Mock MonitoringSubscriptionRepository subscriptionRepository;

    NotificationController controller;

    @BeforeEach
    void setUp() {
        controller = new NotificationController(emailService, subscriptionRepository);
    }

    private User user(Long id, String email) {
        User u = new User();
        u.setId(id);
        u.setEmail(email);
        return u;
    }

    private MonitoringSubscription subscription(boolean active) {
        MonitoringSubscription sub = new MonitoringSubscription();
        sub.setUserId(1L);
        sub.setTargetType(TargetType.WEB);
        sub.setTargetId("https://exemple.fr");
        sub.setActive(active);
        return sub;
    }

    @Test
    void testEmailRejectedWhenUserFollowsNoResource() {
        when(subscriptionRepository.findByUserId(1L)).thenReturn(List.of());

        ApiException ex = assertThrows(ApiException.class,
                () -> controller.testEmail(user(1L, "admin1@greenops.fr")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verifyNoInteractions(emailService);
    }

    @Test
    void testEmailRejectedWhenAllSubscriptionsAreInactive() {
        when(subscriptionRepository.findByUserId(1L)).thenReturn(List.of(subscription(false)));

        ApiException ex = assertThrows(ApiException.class,
                () -> controller.testEmail(user(1L, "admin1@greenops.fr")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verifyNoInteractions(emailService);
    }

    @Test
    void testEmailRejectedWhenEmailIsInvalid() {
        when(subscriptionRepository.findByUserId(1L)).thenReturn(List.of(subscription(true)));

        ApiException ex = assertThrows(ApiException.class,
                () -> controller.testEmail(user(1L, "admin@greenops.local")));

        assertEquals(HttpStatus.BAD_REQUEST, ex.getStatus());
        verifyNoInteractions(emailService);
    }

    @Test
    void testEmailSucceedsWhenUserHasActiveSubscriptionAndValidEmail() {
        when(subscriptionRepository.findByUserId(1L)).thenReturn(List.of(subscription(true)));

        MessageResponse response = controller.testEmail(user(1L, "admin1@greenops.fr"));

        assertEquals("Email de test envoyé à admin1@greenops.fr", response.message());
        verify(emailService).sendTestEmail("admin1@greenops.fr");
    }
}

package com.greenops.activity;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.greenops.auth.User;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

@ExtendWith(MockitoExtension.class)
class UserActivityControllerTest {

    @Mock
    UserActivityRepository repository;

    UserActivityController controller;
    User user;

    @BeforeEach
    void setUp() {
        controller = new UserActivityController(repository, new ObjectMapper());
        user = new User();
        user.setId(42L);
        user.setEmail("dev@greenops.fr");
    }

    @Test
    void listReturnsOnlyAuthenticatedUsersActivities() {
        UserActivity item = new UserActivity();
        item.setId("act-1");
        item.setUserId(42L);
        item.setModule("AUDIT_WEB");
        item.setTitle("https://exemple.fr");
        item.setSubtitle("EcoIndex 82");
        item.setRoute("/audit-web");
        item.setCreatedAt(Instant.now());

        when(repository.findByUserIdOrderByCreatedAtDesc(42L)).thenReturn(List.of(item));

        var result = controller.list(user);

        assertEquals(1, result.size());
        assertEquals("https://exemple.fr", result.get(0).title());
    }

    @Test
    void createAndToggleFavoritePersistState() {
        when(repository.save(any(UserActivity.class))).thenAnswer(i -> i.getArgument(0));

        var req = new UserActivityController.CreateActivityRequest(
                "act-99", "GIT_CI", "org/repo", "1.2 kWh", "/git-analyzer", false, false, null);
        var created = controller.create(user, req);

        assertEquals("act-99", created.id());
        assertFalse(created.isFavorite());

        UserActivity stored = new UserActivity();
        stored.setId("act-99");
        stored.setUserId(42L);
        stored.setModule("GIT_CI");
        stored.setTitle("org/repo");
        stored.setSubtitle("1.2 kWh");
        stored.setRoute("/git-analyzer");
        stored.setCreatedAt(Instant.now());
        stored.setFavorite(false);

        when(repository.findByIdAndUserId("act-99", 42L)).thenReturn(Optional.of(stored));

        var toggled = controller.toggleFavorite(user, "act-99");
        assertEquals(HttpStatus.OK, toggled.getStatusCode());
        assertTrue(toggled.getBody().isFavorite());
    }

    @Test
    void deleteReturnsNotFoundWhenNotOwned() {
        when(repository.findByIdAndUserId("act-other", 42L)).thenReturn(Optional.empty());

        var resp = controller.delete(user, "act-other");

        assertEquals(HttpStatus.NOT_FOUND, resp.getStatusCode());
        verify(repository, never()).delete(any());
    }
}

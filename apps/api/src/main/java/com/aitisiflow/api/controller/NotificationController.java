package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.NotificationDto;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.service.NotificationService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public List<NotificationDto> list(@AuthenticationPrincipal AuthenticatedUser user) {
        return notificationService.listForUser(user.getId())
                .stream()
                .map(NotificationDto::from)
                .toList();
    }

    @GetMapping("/unread-count")
    public Map<String, Long> unreadCount(@AuthenticationPrincipal AuthenticatedUser user) {
        return Map.of("count", notificationService.unreadCount(user.getId()));
    }

    @PatchMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(
            @PathVariable UUID id,
            @AuthenticationPrincipal AuthenticatedUser user) {
        notificationService.markRead(id, user.getId());
    }
}

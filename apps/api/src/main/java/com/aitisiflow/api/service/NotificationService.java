package com.aitisiflow.api.service;

import com.aitisiflow.api.entity.NotificationEntity;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.NotificationRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;

    public NotificationService(NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Transactional
    public void notifyUser(UUID userId, String title, String message, String targetType, String targetId) {
        if (userId == null) return;
        NotificationEntity n = new NotificationEntity();
        n.setId(UUID.randomUUID());
        n.setUserId(userId);
        n.setTitle(title);
        n.setMessage(message);
        n.setTargetType(targetType);
        n.setTargetId(targetId);
        n.setRead(false);
        notificationRepository.save(n);
    }

    public List<NotificationEntity> listForUser(UUID userId) {
        return notificationRepository.findTop50ByUserIdOrderByCreatedAtDesc(userId);
    }

    public long unreadCount(UUID userId) {
        return notificationRepository.countByUserIdAndIsReadFalse(userId);
    }

    @Transactional
    public void markRead(UUID notificationId, UUID userId) {
        NotificationEntity n = notificationRepository.findById(notificationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Notification not found."));
        if (!n.getUserId().equals(userId)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Cannot modify another user's notification.");
        }
        n.setRead(true);
        notificationRepository.save(n);
    }
}

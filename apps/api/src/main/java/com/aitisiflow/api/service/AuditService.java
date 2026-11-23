package com.aitisiflow.api.service;

import com.aitisiflow.api.entity.AuditLogEntity;
import com.aitisiflow.api.repository.AuditLogRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void record(
            AuthenticatedUser actor,
            String action,
            String targetType,
            String targetId,
            Map<String, Object> details) {
        AuditLogEntity log = new AuditLogEntity();
        log.setId(UUID.randomUUID());
        log.setActorId(actor != null ? actor.getId() : null);
        log.setActorEmail(actor != null ? actor.getEmail() : "system");
        log.setActorRole(actor != null ? actor.getRole().name() : "SYSTEM");
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setDetails(details != null ? details : Map.of());
        auditLogRepository.save(log);
    }
}

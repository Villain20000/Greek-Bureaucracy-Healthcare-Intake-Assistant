package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.AuditLogEntity;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface AuditLogRepository extends JpaRepository<AuditLogEntity, UUID> {
    List<AuditLogEntity> findTop200ByOrderByCreatedAtDesc();
    Optional<AuditLogEntity> findTop1ByOrderByCreatedAtDesc();
    List<AuditLogEntity> findAllByOrderByCreatedAtAsc();
    Page<AuditLogEntity> findByActionContainingIgnoreCaseOrActorEmailContainingIgnoreCaseOrderByCreatedAtDesc(
            String action, String actorEmail, Pageable pageable);
    Page<AuditLogEntity> findAllByOrderByCreatedAtDesc(Pageable pageable);
}

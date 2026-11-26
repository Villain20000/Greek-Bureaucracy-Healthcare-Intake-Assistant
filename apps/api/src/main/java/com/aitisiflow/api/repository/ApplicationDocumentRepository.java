package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.ApplicationDocumentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApplicationDocumentRepository extends JpaRepository<ApplicationDocumentEntity, UUID> {
    List<ApplicationDocumentEntity> findByApplicationIdOrderByCreatedAtDesc(UUID applicationId);
}

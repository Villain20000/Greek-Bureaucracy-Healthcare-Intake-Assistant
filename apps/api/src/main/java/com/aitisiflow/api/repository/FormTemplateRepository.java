package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.FormTemplateEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FormTemplateRepository extends JpaRepository<FormTemplateEntity, UUID> {
    Optional<FormTemplateEntity> findBySlug(String slug);
    List<FormTemplateEntity> findByIsActiveTrueOrderByTitleAsc();
    List<FormTemplateEntity> findAllByOrderByUpdatedAtDesc();
    boolean existsBySlug(String slug);
}

package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.ApplicationCommentEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ApplicationCommentRepository extends JpaRepository<ApplicationCommentEntity, UUID> {
    List<ApplicationCommentEntity> findByApplicationIdOrderByCreatedAtAsc(UUID applicationId);
    List<ApplicationCommentEntity> findByApplicationIdAndInternalOnlyFalseOrderByCreatedAtAsc(UUID applicationId);
}

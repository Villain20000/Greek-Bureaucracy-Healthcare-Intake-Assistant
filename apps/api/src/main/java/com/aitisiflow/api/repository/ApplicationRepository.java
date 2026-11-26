package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.ApplicationEntity;
import com.aitisiflow.api.entity.ApplicationStatus;
import com.aitisiflow.api.entity.TemplateCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<ApplicationEntity, UUID>, JpaSpecificationExecutor<ApplicationEntity> {

    List<ApplicationEntity> findByUserIdOrderByUpdatedAtDesc(UUID userId);

    List<ApplicationEntity> findByTemplateCategoryAndStatusNotOrderByUpdatedAtDesc(
            TemplateCategory category, ApplicationStatus excludedStatus);

    List<ApplicationEntity> findByTemplateCategoryOrderByUpdatedAtDesc(TemplateCategory category);

    List<ApplicationEntity> findAllByOrderByUpdatedAtDesc();

    List<ApplicationEntity> findByEscalatedFalseAndSlaDueAtBeforeAndStatusIn(
            Instant cutoff, List<ApplicationStatus> statuses);

    @Query("""
        SELECT a FROM ApplicationEntity a
        WHERE a.template.slug = :templateSlug
          AND a.status IN :activeStatuses
          AND (:excludeId IS NULL OR a.id <> :excludeId)
          AND ((:afm IS NOT NULL AND a.afm = :afm) OR (:amka IS NOT NULL AND a.amka = :amka))
        ORDER BY a.updatedAt DESC
    """)
    List<ApplicationEntity> findActiveDuplicates(
            @Param("templateSlug") String templateSlug,
            @Param("afm") String afm,
            @Param("amka") String amka,
            @Param("excludeId") UUID excludeId,
            @Param("activeStatuses") List<ApplicationStatus> activeStatuses);

    Optional<ApplicationEntity> findByProtocolNumber(String protocolNumber);
}

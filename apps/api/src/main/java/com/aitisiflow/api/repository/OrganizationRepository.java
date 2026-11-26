package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.OrganizationEntity;
import com.aitisiflow.api.entity.OrganizationType;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrganizationRepository extends JpaRepository<OrganizationEntity, UUID> {
    Optional<OrganizationEntity> findByCode(String code);
    List<OrganizationEntity> findByIsActiveTrueOrderByNameAsc();
    Optional<OrganizationEntity> findFirstByTypeAndIsActiveTrueOrderByCreatedAtAsc(OrganizationType type);
}

package com.aitisiflow.api.repository;

import com.aitisiflow.api.entity.ProtocolSequenceEntity;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ProtocolSequenceRepository extends JpaRepository<ProtocolSequenceEntity, Integer> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM ProtocolSequenceEntity p WHERE p.year = :year")
    Optional<ProtocolSequenceEntity> findByYearForUpdate(@Param("year") Integer year);
}

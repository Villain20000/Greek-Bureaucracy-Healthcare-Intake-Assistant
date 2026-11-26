package com.aitisiflow.api.service;

import com.aitisiflow.api.entity.AuditLogEntity;
import com.aitisiflow.api.repository.AuditLogRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class AuditService {

    public static final String GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

    public record ChainVerificationResult(boolean valid, long totalEntries, String brokenEntryId) {}

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public synchronized void record(
            AuthenticatedUser actor,
            String action,
            String targetType,
            String targetId,
            Map<String, Object> details) {
        String prevHash = auditLogRepository.findTop1ByOrderByCreatedAtDesc()
                .map(AuditLogEntity::getEntryHash)
                .orElse(GENESIS_HASH);

        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        AuditLogEntity log = new AuditLogEntity();
        log.setId(UUID.randomUUID());
        log.setActorId(actor != null ? actor.getId() : null);
        log.setActorEmail(actor != null ? actor.getEmail() : "system");
        log.setActorRole(actor != null ? actor.getRole().name() : "SYSTEM");
        log.setOrganizationId(actor != null ? actor.getOrganizationId() : null);
        log.setAction(action);
        log.setTargetType(targetType);
        log.setTargetId(targetId);
        log.setDetails(details != null ? details : Map.of());
        log.setCreatedAt(now);
        log.setPrevHash(prevHash);
        log.setEntryHash(computeEntryHash(log));
        auditLogRepository.save(log);
    }

    @Transactional(readOnly = true)
    public ChainVerificationResult verifyChain() {
        List<AuditLogEntity> entries = auditLogRepository.findAllByOrderByCreatedAtAsc();
        String expectedPrev = GENESIS_HASH;
        for (AuditLogEntity entry : entries) {
            if (entry.getEntryHash() == null || entry.getPrevHash() == null) {
                continue;
            }
            if (!expectedPrev.equals(entry.getPrevHash())) {
                return new ChainVerificationResult(false, entries.size(), entry.getId().toString());
            }
            String recomputed = computeEntryHash(entry);
            if (!recomputed.equals(entry.getEntryHash())) {
                return new ChainVerificationResult(false, entries.size(), entry.getId().toString());
            }
            expectedPrev = entry.getEntryHash();
        }
        return new ChainVerificationResult(true, entries.size(), null);
    }

    private static String computeEntryHash(AuditLogEntity log) {
        String canonical = String.join("|",
                log.getPrevHash() != null ? log.getPrevHash() : GENESIS_HASH,
                log.getId().toString(),
                log.getActorEmail(),
                log.getActorRole(),
                log.getAction(),
                log.getTargetType(),
                log.getTargetId() != null ? log.getTargetId() : "",
                log.getCreatedAt().truncatedTo(ChronoUnit.MILLIS).toString()
        );
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(canonical.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}

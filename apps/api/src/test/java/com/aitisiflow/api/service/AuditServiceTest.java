package com.aitisiflow.api.service;

import com.aitisiflow.api.entity.AuditLogEntity;
import com.aitisiflow.api.repository.AuditLogRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuditServiceTest {

    @Mock
    private AuditLogRepository auditLogRepository;

    @InjectMocks
    private AuditService auditService;

    @Test
    void record_computesHashChain_andVerifyChainDetectsTampering() {
        when(auditLogRepository.findTop1ByOrderByCreatedAtDesc()).thenReturn(Optional.empty());
        when(auditLogRepository.save(any(AuditLogEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        auditService.record(null, "TEST_ACTION", "Application", "app-1", Map.of("k", "v"));

        ArgumentCaptor<AuditLogEntity> captor = ArgumentCaptor.forClass(AuditLogEntity.class);
        verify(auditLogRepository).save(captor.capture());
        AuditLogEntity saved = captor.getValue();

        assertEquals(AuditService.GENESIS_HASH, saved.getPrevHash());
        assertNotNull(saved.getEntryHash());
        assertEquals(64, saved.getEntryHash().length());

        // Valid chain check
        when(auditLogRepository.findAllByOrderByCreatedAtAsc()).thenReturn(List.of(saved));
        AuditService.ChainVerificationResult validRes = auditService.verifyChain();
        assertTrue(validRes.valid());
        assertEquals(1, validRes.totalEntries());
        assertNull(validRes.brokenEntryId());

        // Tamper with action -> verifyChain must fail and identify brokenEntryId
        saved.setAction("TAMPERED_ACTION");
        AuditService.ChainVerificationResult tamperedRes = auditService.verifyChain();
        assertFalse(tamperedRes.valid());
        assertEquals(saved.getId().toString(), tamperedRes.brokenEntryId());
    }

    @Test
    void verifyChain_detectsBrokenPrevHashLink() {
        AuditLogEntity broken = new AuditLogEntity();
        broken.setId(UUID.randomUUID());
        broken.setActorEmail("system");
        broken.setActorRole("SYSTEM");
        broken.setAction("TEST");
        broken.setTargetType("User");
        broken.setCreatedAt(Instant.now());
        broken.setPrevHash("wrong_prev_hash");
        broken.setEntryHash("some_hash");

        when(auditLogRepository.findAllByOrderByCreatedAtAsc()).thenReturn(List.of(broken));
        AuditService.ChainVerificationResult res = auditService.verifyChain();
        assertFalse(res.valid());
        assertEquals(broken.getId().toString(), res.brokenEntryId());
    }
}

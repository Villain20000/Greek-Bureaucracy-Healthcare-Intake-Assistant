package com.aitisiflow.api.service;

import com.aitisiflow.api.entity.ApplicationEntity;
import com.aitisiflow.api.entity.ApplicationStatus;
import com.aitisiflow.api.repository.ApplicationRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class SlaMonitorService {

    private final ApplicationRepository applicationRepository;
    private final AuditService auditService;

    public SlaMonitorService(ApplicationRepository applicationRepository, AuditService auditService) {
        this.applicationRepository = applicationRepository;
        this.auditService = auditService;
    }

    @Scheduled(fixedDelay = 300000)
    @Transactional
    public void checkSlaBreaches() {
        List<ApplicationEntity> overdue = applicationRepository.findByEscalatedFalseAndSlaDueAtBeforeAndStatusIn(
                Instant.now(),
                List.of(ApplicationStatus.SUBMITTED, ApplicationStatus.UNDER_REVIEW)
        );
        for (ApplicationEntity app : overdue) {
            app.setEscalated(true);
            applicationRepository.save(app);
            auditService.record(
                    null,
                    "APPLICATION_SLA_BREACHED",
                    "Application",
                    app.getId().toString(),
                    Map.of(
                            "protocolNumber", app.getProtocolNumber() != null ? app.getProtocolNumber() : "",
                            "slaDueAt", app.getSlaDueAt().toString()
                    )
            );
        }
    }
}

package com.aitisiflow.api.service;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.*;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.ApplicationRepository;
import com.aitisiflow.api.repository.FormTemplateRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.validator.GreekValidators;
import com.aitisiflow.api.validator.SchemaRuleEngine;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class ApplicationService {

    private static final List<ApplicationStatus> ACTIVE_DUPLICATE_STATUSES = List.of(
            ApplicationStatus.DRAFT,
            ApplicationStatus.SUBMITTED,
            ApplicationStatus.UNDER_REVIEW,
            ApplicationStatus.NEEDS_CORRECTION
    );

    private final ApplicationRepository applicationRepository;
    private final FormTemplateRepository templateRepository;
    private final SchemaRuleEngine ruleEngine;
    private final ProtocolNumberService protocolNumberService;
    private final AuditService auditService;

    public ApplicationService(
            ApplicationRepository applicationRepository,
            FormTemplateRepository templateRepository,
            SchemaRuleEngine ruleEngine,
            ProtocolNumberService protocolNumberService,
            AuditService auditService) {
        this.applicationRepository = applicationRepository;
        this.templateRepository = templateRepository;
        this.ruleEngine = ruleEngine;
        this.protocolNumberService = protocolNumberService;
        this.auditService = auditService;
    }

    public List<ApplicationDto> listForUser(AuthenticatedUser user, ApplicationStatus statusFilter) {
        List<ApplicationEntity> entities = switch (user.getRole()) {
            case CITIZEN -> applicationRepository.findByUserIdOrderByUpdatedAtDesc(user.getId());
            case DYPA_OFFICER -> applicationRepository.findByTemplateCategoryAndStatusNotOrderByUpdatedAtDesc(
                    TemplateCategory.PUBLIC_SECTOR, ApplicationStatus.DRAFT);
            case CLINIC_STAFF -> applicationRepository.findByTemplateCategoryOrderByUpdatedAtDesc(
                    TemplateCategory.HEALTHCARE);
            case SYSTEM_ADMIN -> applicationRepository.findAllByOrderByUpdatedAtDesc();
            case SCHEMA_ARCHITECT -> throw new ApiException(
                    HttpStatus.FORBIDDEN, "Schema Architects manage templates, not citizen applications.");
        };

        return entities.stream()
                .filter(a -> statusFilter == null || a.getStatus() == statusFilter)
                .map(a -> ApplicationDto.from(a, false))
                .toList();
    }

    public ApplicationDto getById(UUID id, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(id);
        enforceReadAccess(app, user);
        return ApplicationDto.from(app, true);
    }

    @Transactional
    public ApplicationDto createDraft(CreateApplicationRequest req, AuthenticatedUser user) {
        FormTemplateEntity template = templateRepository.findBySlug(req.templateSlug())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Template not found: " + req.templateSlug()));

        if (!template.isActive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This form template is currently inactive.");
        }

        if (user.getRole() == UserRole.CLINIC_STAFF && template.getCategory() != TemplateCategory.HEALTHCARE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Clinic staff can only create Healthcare intake forms.");
        }

        Map<String, Object> formData = req.formData() != null ? new HashMap<>(req.formData()) : new HashMap<>();

        ApplicationEntity app = new ApplicationEntity();
        app.setId(UUID.randomUUID());
        app.setTemplate(template);
        app.setUserId(user.getRole() == UserRole.CITIZEN ? user.getId() : null);
        app.setStatus(ApplicationStatus.DRAFT);
        if (template.getCategory() == TemplateCategory.HEALTHCARE) {
            app.setTriagePriority(TriagePriority.ROUTINE);
        }
        applyFormDataMetadata(app, template, formData);

        ApplicationEntity saved = applicationRepository.save(app);
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public ApplicationDto updateDraft(UUID id, UpdateApplicationRequest req, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(id);
        enforceWriteAccess(app, user);

        if (app.getStatus() != ApplicationStatus.DRAFT && app.getStatus() != ApplicationStatus.NEEDS_CORRECTION) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only DRAFT or NEEDS_CORRECTION applications can be edited.");
        }

        Map<String, Object> formData = req.formData() != null ? new HashMap<>(req.formData()) : new HashMap<>();
        applyFormDataMetadata(app, app.getTemplate(), formData);

        ApplicationEntity saved = applicationRepository.save(app);
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public ApplicationDto submit(UUID id, UpdateApplicationRequest req, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(id);
        enforceWriteAccess(app, user);

        if (app.getStatus() != ApplicationStatus.DRAFT && app.getStatus() != ApplicationStatus.NEEDS_CORRECTION) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Application has already been submitted.");
        }

        if (req != null && req.formData() != null) {
            applyFormDataMetadata(app, app.getTemplate(), new HashMap<>(req.formData()));
        }

        Map<String, String> fieldErrors = ruleEngine.validateSubmission(app.getTemplate().getSchema(), app.getFormData());
        if (!fieldErrors.isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Please fix validation errors before submitting.", fieldErrors);
        }

        if (app.getProtocolNumber() == null) {
            app.setProtocolNumber(protocolNumberService.nextProtocolNumber());
        }
        app.setStatus(ApplicationStatus.SUBMITTED);
        app.setSubmittedAt(Instant.now());

        ApplicationEntity saved = applicationRepository.save(app);
        auditService.record(
                user,
                "APPLICATION_SUBMITTED",
                "Application",
                saved.getId().toString(),
                Map.of(
                        "protocolNumber", saved.getProtocolNumber(),
                        "templateSlug", saved.getTemplate().getSlug()
                )
        );
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public ApplicationDto dypaReview(UUID id, DypaReviewRequest req, AuthenticatedUser officer) {
        ApplicationEntity app = findOrThrow(id);
        if (app.getTemplate().getCategory() != TemplateCategory.PUBLIC_SECTOR) {
            throw new ApiException(HttpStatus.FORBIDDEN, "DYPA officers can only review PUBLIC_SECTOR applications.");
        }
        if (app.getStatus() == ApplicationStatus.DRAFT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Cannot review a DRAFT application.");
        }

        app.setStatus(req.status());
        app.setReviewerNotes(req.reviewerNotes());
        if (req.verifiedDocs() != null) {
            app.setVerifiedDocs(new HashMap<>(req.verifiedDocs()));
        }
        app.setReviewedBy(officer.getId());
        app.setReviewedAt(Instant.now());

        ApplicationEntity saved = applicationRepository.save(app);
        auditService.record(
                officer,
                "DYPA_STATUS_CHANGED",
                "Application",
                saved.getId().toString(),
                Map.of(
                        "protocolNumber", Objects.toString(saved.getProtocolNumber(), ""),
                        "newStatus", req.status().name()
                )
        );
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public ApplicationDto clinicTriage(UUID id, ClinicTriageRequest req, AuthenticatedUser staff) {
        ApplicationEntity app = findOrThrow(id);
        if (app.getTemplate().getCategory() != TemplateCategory.HEALTHCARE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Clinic staff can only triage HEALTHCARE intakes.");
        }

        app.setTriagePriority(req.triagePriority());
        if (req.status() != null) {
            app.setStatus(req.status());
        }
        if (req.reviewerNotes() != null) {
            app.setReviewerNotes(req.reviewerNotes());
        }
        app.setReviewedBy(staff.getId());
        app.setReviewedAt(Instant.now());

        ApplicationEntity saved = applicationRepository.save(app);
        auditService.record(
                staff,
                "CLINIC_TRIAGE_UPDATED",
                "Application",
                saved.getId().toString(),
                Map.of(
                        "triagePriority", req.triagePriority().name(),
                        "status", saved.getStatus().name()
                )
        );
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public List<ApplicationDto> dypaBatchApprove(BatchApproveRequest req, AuthenticatedUser officer) {
        List<ApplicationDto> updated = new ArrayList<>();
        for (UUID id : req.ids()) {
            ApplicationEntity app = findOrThrow(id);
            if (app.getTemplate().getCategory() != TemplateCategory.PUBLIC_SECTOR
                    || app.getStatus() == ApplicationStatus.DRAFT) {
                continue;
            }
            app.setStatus(ApplicationStatus.APPROVED);
            if (req.reviewerNotes() != null && !req.reviewerNotes().isBlank()) {
                app.setReviewerNotes(req.reviewerNotes());
            }
            app.setReviewedBy(officer.getId());
            app.setReviewedAt(Instant.now());
            ApplicationEntity saved = applicationRepository.save(app);
            updated.add(ApplicationDto.from(saved, false));
        }
        auditService.record(
                officer,
                "DYPA_BATCH_APPROVED",
                "Application",
                updated.size() + " items",
                Map.of("count", updated.size())
        );
        return updated;
    }

    @Transactional
    public ApplicationDto recordVitals(UUID id, VitalsRequest req, AuthenticatedUser staff) {
        ApplicationEntity app = findOrThrow(id);
        if (app.getTemplate().getCategory() != TemplateCategory.HEALTHCARE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Clinic staff can only record vitals on HEALTHCARE intakes.");
        }
        Map<String, Object> formData = new HashMap<>(app.getFormData());
        Map<String, Object> vitals = new LinkedHashMap<>();
        if (req.bloodPressure() != null) vitals.put("bloodPressure", req.bloodPressure());
        if (req.heartRate() != null) vitals.put("heartRate", req.heartRate());
        if (req.temperatureC() != null) vitals.put("temperatureC", req.temperatureC());
        if (req.spo2() != null) vitals.put("spo2", req.spo2());
        vitals.put("recordedAt", Instant.now().toString());
        formData.put("_vitals", vitals);
        app.setFormData(formData);

        ApplicationEntity saved = applicationRepository.save(app);
        auditService.record(
                staff,
                "CLINIC_VITALS_RECORDED",
                "Application",
                saved.getId().toString(),
                vitals
        );
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public void deleteDraft(UUID id, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(id);
        enforceWriteAccess(app, user);
        if (app.getStatus() != ApplicationStatus.DRAFT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only DRAFT applications can be deleted.");
        }
        applicationRepository.delete(app);
    }

    public DuplicateCheckResponse checkDuplicate(String templateSlug, String afm, String amka, UUID excludeId) {
        String normAfm = afm != null && !afm.isBlank() ? GreekValidators.normalizeDigits(afm) : null;
        String normAmka = amka != null && !amka.isBlank() ? GreekValidators.normalizeDigits(amka) : null;

        if (normAfm == null && normAmka == null) {
            return new DuplicateCheckResponse(false, null);
        }

        List<ApplicationEntity> matches = applicationRepository.findActiveDuplicates(
                templateSlug, normAfm, normAmka, excludeId, ACTIVE_DUPLICATE_STATUSES);

        if (matches.isEmpty()) {
            return new DuplicateCheckResponse(false, null);
        }

        ApplicationEntity first = matches.get(0);
        return new DuplicateCheckResponse(
                true,
                new DuplicateSummary(first.getId(), first.getStatus(), first.getProtocolNumber(), first.getUpdatedAt())
        );
    }

    private void applyFormDataMetadata(ApplicationEntity app, FormTemplateEntity template, Map<String, Object> formData) {
        app.setFormData(formData);
        app.setApplicantName(extractString(formData, "fullName"));

        String rawAfm = extractString(formData, "afm");
        app.setAfm(rawAfm != null ? truncate(GreekValidators.normalizeDigits(rawAfm), 9) : null);

        String rawAmka = extractString(formData, "amka");
        app.setAmka(rawAmka != null ? truncate(GreekValidators.normalizeDigits(rawAmka), 11) : null);

        app.setRequiredDocs(ruleEngine.evaluateDocumentChecklist(template.getSchema(), formData));
    }

    private String extractString(Map<String, Object> data, String key) {
        Object val = data.get(key);
        if (val == null) return null;
        String str = String.valueOf(val).trim();
        return str.isEmpty() ? null : str;
    }

    private String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }

    private ApplicationEntity findOrThrow(UUID id) {
        return applicationRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Application not found."));
    }

    private void enforceReadAccess(ApplicationEntity app, AuthenticatedUser user) {
        switch (user.getRole()) {
            case SYSTEM_ADMIN -> {}
            case CITIZEN -> {
                if (!Objects.equals(app.getUserId(), user.getId())) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "You can only view your own applications.");
                }
            }
            case DYPA_OFFICER -> {
                if (app.getTemplate().getCategory() != TemplateCategory.PUBLIC_SECTOR || app.getStatus() == ApplicationStatus.DRAFT) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Access restricted to submitted PUBLIC_SECTOR applications.");
                }
            }
            case CLINIC_STAFF -> {
                if (app.getTemplate().getCategory() != TemplateCategory.HEALTHCARE) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Access restricted to HEALTHCARE applications.");
                }
            }
            case SCHEMA_ARCHITECT -> throw new ApiException(HttpStatus.FORBIDDEN, "Schema Architects do not have access to citizen applications.");
        }
    }

    private void enforceWriteAccess(ApplicationEntity app, AuthenticatedUser user) {
        if (user.getRole() == UserRole.CITIZEN) {
            if (!Objects.equals(app.getUserId(), user.getId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "You can only modify your own applications.");
            }
        } else if (user.getRole() == UserRole.CLINIC_STAFF) {
            if (app.getTemplate().getCategory() != TemplateCategory.HEALTHCARE) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Clinic staff can only modify HEALTHCARE intakes.");
            }
        } else if (user.getRole() != UserRole.SYSTEM_ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your role cannot modify draft form data.");
        }
    }
}

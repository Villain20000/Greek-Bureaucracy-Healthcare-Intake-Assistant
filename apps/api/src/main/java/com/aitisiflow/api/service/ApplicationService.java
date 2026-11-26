package com.aitisiflow.api.service;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.*;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.*;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.validator.GreekValidators;
import com.aitisiflow.api.validator.SchemaRuleEngine;
import jakarta.persistence.criteria.Predicate;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class ApplicationService {

    public record DocumentDownload(ApplicationDocumentEntity metadata, Resource resource) {}

    private static final List<ApplicationStatus> ACTIVE_DUPLICATE_STATUSES = List.of(
            ApplicationStatus.DRAFT,
            ApplicationStatus.SUBMITTED,
            ApplicationStatus.UNDER_REVIEW,
            ApplicationStatus.NEEDS_CORRECTION
    );

    private final ApplicationRepository applicationRepository;
    private final FormTemplateRepository templateRepository;
    private final OrganizationRepository organizationRepository;
    private final ApplicationCommentRepository commentRepository;
    private final ApplicationDocumentRepository documentRepository;
    private final SchemaRuleEngine ruleEngine;
    private final ProtocolNumberService protocolNumberService;
    private final AuditService auditService;
    private final NotificationService notificationService;
    private final StorageService storageService;

    public ApplicationService(
            ApplicationRepository applicationRepository,
            FormTemplateRepository templateRepository,
            OrganizationRepository organizationRepository,
            ApplicationCommentRepository commentRepository,
            ApplicationDocumentRepository documentRepository,
            SchemaRuleEngine ruleEngine,
            ProtocolNumberService protocolNumberService,
            AuditService auditService,
            NotificationService notificationService,
            StorageService storageService) {
        this.applicationRepository = applicationRepository;
        this.templateRepository = templateRepository;
        this.organizationRepository = organizationRepository;
        this.commentRepository = commentRepository;
        this.documentRepository = documentRepository;
        this.ruleEngine = ruleEngine;
        this.protocolNumberService = protocolNumberService;
        this.auditService = auditService;
        this.notificationService = notificationService;
        this.storageService = storageService;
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

        boolean maskPii = user.getRole() == UserRole.DYPA_OFFICER || user.getRole() == UserRole.CLINIC_STAFF;

        return entities.stream()
                .filter(a -> matchesTenant(a, user))
                .filter(a -> statusFilter == null || a.getStatus() == statusFilter)
                .map(a -> ApplicationDto.from(a, false, maskPii))
                .toList();
    }

    public PageResponse<ApplicationDto> listPaged(
            AuthenticatedUser user,
            ApplicationStatus status,
            TriagePriority priority,
            String q,
            boolean assignedToMe,
            int page,
            int size) {
        if (user.getRole() == UserRole.SCHEMA_ARCHITECT) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Schema Architects manage templates, not citizen applications.");
        }

        int safePage = Math.max(0, page);
        int safeSize = Math.min(100, Math.max(1, size));

        Specification<ApplicationEntity> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            switch (user.getRole()) {
                case CITIZEN -> predicates.add(cb.equal(root.get("userId"), user.getId()));
                case DYPA_OFFICER -> {
                    predicates.add(cb.equal(root.get("template").get("category"), TemplateCategory.PUBLIC_SECTOR));
                    predicates.add(cb.notEqual(root.get("status"), ApplicationStatus.DRAFT));
                    if (user.getOrganizationId() != null) {
                        predicates.add(cb.or(
                                cb.isNull(root.get("organizationId")),
                                cb.equal(root.get("organizationId"), user.getOrganizationId())
                        ));
                    }
                }
                case CLINIC_STAFF -> {
                    predicates.add(cb.equal(root.get("template").get("category"), TemplateCategory.HEALTHCARE));
                    if (user.getOrganizationId() != null) {
                        predicates.add(cb.or(
                                cb.isNull(root.get("organizationId")),
                                cb.equal(root.get("organizationId"), user.getOrganizationId())
                        ));
                    }
                }
                case SYSTEM_ADMIN -> {}
                default -> {}
            }

            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (priority != null) {
                predicates.add(cb.equal(root.get("triagePriority"), priority));
            }
            if (assignedToMe) {
                predicates.add(cb.equal(root.get("assignedTo"), user.getId()));
            }
            if (q != null && !q.isBlank()) {
                String pattern = "%" + q.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.get("protocolNumber"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("applicantName"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("afm"), "")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("amka"), "")), pattern)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<ApplicationEntity> result = applicationRepository.findAll(
                spec, PageRequest.of(safePage, safeSize, Sort.by(Sort.Direction.DESC, "updatedAt")));

        boolean maskPii = user.getRole() == UserRole.DYPA_OFFICER || user.getRole() == UserRole.CLINIC_STAFF;
        List<ApplicationDto> items = result.getContent().stream()
                .map(a -> ApplicationDto.from(a, false, maskPii))
                .toList();

        return new PageResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    public ApplicationDto getById(UUID id, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(id);
        enforceReadAccess(app, user);
        return ApplicationDto.from(app, true, false);
    }

    public PiiRevealDto revealPii(UUID id, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(id);
        enforceReadAccess(app, user);
        auditService.record(
                user,
                "PII_ACCESSED",
                "Application",
                app.getId().toString(),
                Map.of("protocolNumber", Objects.toString(app.getProtocolNumber(), ""))
        );
        return new PiiRevealDto(app.getId(), app.getAfm(), app.getAmka());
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
        app.setOrganizationId(resolveOrganizationId(req.organizationId(), template.getCategory(), user));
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
        Instant now = Instant.now();
        app.setStatus(ApplicationStatus.SUBMITTED);
        app.setSubmittedAt(now);
        if (app.getSlaDueAt() == null) {
            long slaHours = app.getTemplate().getCategory() == TemplateCategory.HEALTHCARE ? 4L : 48L;
            app.setSlaDueAt(now.plus(slaHours, ChronoUnit.HOURS));
        }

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
    public ApplicationDto claim(UUID id, AuthenticatedUser officer) {
        ApplicationEntity app = findOrThrow(id);
        enforceReadAccess(app, officer);
        app.setAssignedTo(officer.getId());
        if (app.getStatus() == ApplicationStatus.SUBMITTED) {
            app.setStatus(ApplicationStatus.UNDER_REVIEW);
        }
        ApplicationEntity saved = applicationRepository.save(app);
        auditService.record(
                officer,
                "APPLICATION_CLAIMED",
                "Application",
                saved.getId().toString(),
                Map.of("protocolNumber", Objects.toString(saved.getProtocolNumber(), ""))
        );
        return ApplicationDto.from(saved, true);
    }

    @Transactional
    public ApplicationDto dypaReview(UUID id, DypaReviewRequest req, AuthenticatedUser officer) {
        ApplicationEntity app = findOrThrow(id);
        if (app.getTemplate().getCategory() != TemplateCategory.PUBLIC_SECTOR) {
            throw new ApiException(HttpStatus.FORBIDDEN, "DYPA officers can only review PUBLIC_SECTOR applications.");
        }
        if (!matchesTenant(app, officer)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Application belongs to a different organization.");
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
        notificationService.notifyUser(
                saved.getUserId(),
                "Application " + Objects.toString(saved.getProtocolNumber(), "") + " " + req.status().name(),
                req.reviewerNotes() != null && !req.reviewerNotes().isBlank()
                        ? req.reviewerNotes()
                        : "Your DYPA application status changed to " + req.status().name() + ".",
                "Application",
                saved.getId().toString()
        );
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
        if (!matchesTenant(app, staff)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Intake belongs to a different clinic.");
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
        notificationService.notifyUser(
                saved.getUserId(),
                "Clinic Triage Update (" + req.triagePriority().name() + ")",
                "Your clinic intake " + Objects.toString(saved.getProtocolNumber(), "") + " status: " + saved.getStatus().name(),
                "Application",
                saved.getId().toString()
        );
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
                    || app.getStatus() == ApplicationStatus.DRAFT
                    || !matchesTenant(app, officer)) {
                continue;
            }
            app.setStatus(ApplicationStatus.APPROVED);
            if (req.reviewerNotes() != null && !req.reviewerNotes().isBlank()) {
                app.setReviewerNotes(req.reviewerNotes());
            }
            app.setReviewedBy(officer.getId());
            app.setReviewedAt(Instant.now());
            ApplicationEntity saved = applicationRepository.save(app);
            notificationService.notifyUser(
                    saved.getUserId(),
                    "Application " + Objects.toString(saved.getProtocolNumber(), "") + " APPROVED",
                    "Your DYPA application has been approved.",
                    "Application",
                    saved.getId().toString()
            );
            updated.add(ApplicationDto.from(saved, false, true));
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
        if (!matchesTenant(app, staff)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Intake belongs to a different clinic.");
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

    public List<ApplicationCommentDto> listComments(UUID applicationId, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(applicationId);
        enforceReadAccess(app, user);
        List<ApplicationCommentEntity> comments = user.getRole() == UserRole.CITIZEN
                ? commentRepository.findByApplicationIdAndInternalOnlyFalseOrderByCreatedAtAsc(applicationId)
                : commentRepository.findByApplicationIdOrderByCreatedAtAsc(applicationId);
        return comments.stream().map(ApplicationCommentDto::from).toList();
    }

    @Transactional
    public ApplicationCommentDto addComment(UUID applicationId, CreateCommentRequest req, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(applicationId);
        enforceReadAccess(app, user);

        boolean internal = req.internalOnly() && user.getRole() != UserRole.CITIZEN;
        ApplicationCommentEntity c = new ApplicationCommentEntity();
        c.setId(UUID.randomUUID());
        c.setApplicationId(applicationId);
        c.setAuthorId(user.getId());
        c.setAuthorName(user.getFullName());
        c.setAuthorRole(user.getRole().name());
        c.setInternalOnly(internal);
        c.setBody(req.body().trim());

        ApplicationCommentEntity saved = commentRepository.save(c);
        if (!internal && user.getRole() != UserRole.CITIZEN) {
            notificationService.notifyUser(
                    app.getUserId(),
                    "New message on " + Objects.toString(app.getProtocolNumber(), "your application"),
                    saved.getBody(),
                    "Application",
                    app.getId().toString()
            );
        }
        return ApplicationCommentDto.from(saved);
    }

    public List<ApplicationDocumentDto> listDocuments(UUID applicationId, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(applicationId);
        enforceReadAccess(app, user);
        return documentRepository.findByApplicationIdOrderByCreatedAtDesc(applicationId)
                .stream().map(ApplicationDocumentDto::from).toList();
    }

    @Transactional
    public ApplicationDocumentDto uploadDocument(
            UUID applicationId, String docKey, MultipartFile file, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(applicationId);
        enforceWriteAccess(app, user);

        StorageService.StoredObject stored = storageService.store(applicationId, file);
        ApplicationDocumentEntity doc = new ApplicationDocumentEntity();
        doc.setId(UUID.randomUUID());
        doc.setApplicationId(applicationId);
        doc.setDocKey(docKey != null && !docKey.isBlank() ? docKey.trim() : "general");
        doc.setFileName(stored.sanitizedFileName());
        doc.setContentType(file.getContentType() != null ? file.getContentType() : "application/octet-stream");
        doc.setSizeBytes(stored.sizeBytes());
        doc.setSha256Checksum(stored.sha256Hex());
        doc.setStorageKey(stored.storageKey());
        doc.setUploadedBy(user.getId());

        ApplicationDocumentEntity saved = documentRepository.save(doc);
        auditService.record(
                user,
                "DOCUMENT_UPLOADED",
                "Application",
                applicationId.toString(),
                Map.of("docKey", saved.getDocKey(), "fileName", saved.getFileName(), "sha256", saved.getSha256Checksum())
        );
        return ApplicationDocumentDto.from(saved);
    }

    public DocumentDownload downloadDocument(UUID applicationId, UUID docId, AuthenticatedUser user) {
        ApplicationEntity app = findOrThrow(applicationId);
        enforceReadAccess(app, user);
        ApplicationDocumentEntity doc = documentRepository.findById(docId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found."));
        if (!doc.getApplicationId().equals(applicationId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Document does not belong to this application.");
        }
        return new DocumentDownload(doc, storageService.loadAsResource(doc.getStorageKey()));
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

    private UUID resolveOrganizationId(UUID requestedOrgId, TemplateCategory category, AuthenticatedUser user) {
        if (requestedOrgId != null) {
            return requestedOrgId;
        }
        if (user.getOrganizationId() != null && user.getRole() != UserRole.CITIZEN) {
            return user.getOrganizationId();
        }
        OrganizationType targetType = category == TemplateCategory.HEALTHCARE
                ? OrganizationType.HEALTHCARE
                : OrganizationType.PUBLIC_SECTOR;
        return organizationRepository.findFirstByTypeAndIsActiveTrueOrderByCreatedAtAsc(targetType)
                .map(OrganizationEntity::getId)
                .orElse(null);
    }

    private boolean matchesTenant(ApplicationEntity app, AuthenticatedUser user) {
        if (user.getRole() == UserRole.SYSTEM_ADMIN || user.getRole() == UserRole.CITIZEN) {
            return true;
        }
        if (user.getOrganizationId() == null || app.getOrganizationId() == null) {
            return true;
        }
        return user.getOrganizationId().equals(app.getOrganizationId());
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
                if (!matchesTenant(app, user)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Application belongs to a different organization.");
                }
            }
            case CLINIC_STAFF -> {
                if (app.getTemplate().getCategory() != TemplateCategory.HEALTHCARE) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Access restricted to HEALTHCARE applications.");
                }
                if (!matchesTenant(app, user)) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "Intake belongs to a different clinic.");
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
            if (!matchesTenant(app, user)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Intake belongs to a different clinic.");
            }
        } else if (user.getRole() != UserRole.SYSTEM_ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your role cannot modify draft form data.");
        }
    }
}

package com.aitisiflow.api.dto;

import com.aitisiflow.api.entity.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class ApiDtos {

    private ApiDtos() {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            @NotBlank String fullName,
            String afm,
            String amka
    ) {}

    public record UpdateProfileRequest(
            @NotBlank String fullName,
            String afm,
            String amka
    ) {}

    public record RefreshRequest(String refreshToken) {}

    public record UpdateUserStatusRequest(@NotNull UserStatus status) {}

    public record UserProfileDto(
            UUID id,
            String email,
            String fullName,
            UserRole role,
            UserStatus status,
            UUID organizationId,
            String afm,
            String amka,
            Instant lastLoginAt,
            Instant createdAt
    ) {
        public static UserProfileDto from(UserEntity u) {
            return new UserProfileDto(
                    u.getId(), u.getEmail(), u.getFullName(),
                    u.getRole(), u.getStatus(), u.getOrganizationId(),
                    u.getAfm(), u.getAmka(),
                    u.getLastLoginAt(), u.getCreatedAt()
            );
        }
    }

    public record AuthResponse(
            String token,
            String refreshToken,
            long expiresIn,
            UserProfileDto user
    ) {}

    public record OrganizationDto(
            UUID id,
            String code,
            String name,
            String nameEl,
            OrganizationType type,
            boolean isActive,
            Instant createdAt
    ) {
        public static OrganizationDto from(OrganizationEntity o) {
            return new OrganizationDto(
                    o.getId(), o.getCode(), o.getName(), o.getNameEl(),
                    o.getType(), o.isActive(), o.getCreatedAt()
            );
        }
    }

    public record CreateOrganizationRequest(
            @NotBlank String code,
            @NotBlank String name,
            @NotBlank String nameEl,
            @NotNull OrganizationType type
    ) {}

    public record UpdateUserOrgRequest(UUID organizationId) {}

    public record FormTemplateDto(
            UUID id,
            String slug,
            String title,
            String titleEl,
            TemplateCategory category,
            String description,
            int version,
            boolean isActive,
            Map<String, Object> schema,
            Instant createdAt,
            Instant updatedAt
    ) {
        public static FormTemplateDto from(FormTemplateEntity t) {
            return new FormTemplateDto(
                    t.getId(), t.getSlug(), t.getTitle(), t.getTitleEl(),
                    t.getCategory(), t.getDescription(), t.getVersion(),
                    t.isActive(), t.getSchema(), t.getCreatedAt(), t.getUpdatedAt()
            );
        }
    }

    public record UpsertTemplateRequest(
            @NotBlank String slug,
            @NotBlank String title,
            @NotBlank String titleEl,
            @NotNull TemplateCategory category,
            @NotBlank String description,
            @NotNull Map<String, Object> schema,
            Boolean isActive
    ) {}

    public record CreateApplicationRequest(
            @NotBlank String templateSlug,
            Map<String, Object> formData,
            UUID organizationId
    ) {}

    public record UpdateApplicationRequest(
            Map<String, Object> formData
    ) {}

    public record DypaReviewRequest(
            @NotNull ApplicationStatus status,
            String reviewerNotes,
            Map<String, Boolean> verifiedDocs
    ) {}

    public record ClinicTriageRequest(
            @NotNull TriagePriority triagePriority,
            ApplicationStatus status,
            String reviewerNotes
    ) {}

    public record BatchApproveRequest(
            @NotNull List<UUID> ids,
            String reviewerNotes
    ) {}

    public record VitalsRequest(
            String bloodPressure,
            Integer heartRate,
            Double temperatureC,
            Integer spo2
    ) {}

    public static String maskAfm(String afm) {
        if (afm == null || afm.length() < 4) return afm;
        return "*".repeat(afm.length() - 4) + afm.substring(afm.length() - 4);
    }

    public static String maskAmka(String amka) {
        if (amka == null || amka.length() < 4) return amka;
        return "*".repeat(amka.length() - 4) + amka.substring(amka.length() - 4);
    }

    public record ApplicationDto(
            UUID id,
            String protocolNumber,
            UUID templateId,
            String templateSlug,
            String templateTitle,
            TemplateCategory templateCategory,
            UUID userId,
            UUID organizationId,
            UUID assignedTo,
            Instant slaDueAt,
            boolean escalated,
            Long optLockVersion,
            ApplicationStatus status,
            TriagePriority triagePriority,
            String applicantName,
            String afm,
            String amka,
            Map<String, Object> formData,
            List<Map<String, Object>> requiredDocs,
            Map<String, Boolean> verifiedDocs,
            String reviewerNotes,
            Instant submittedAt,
            Instant reviewedAt,
            Instant createdAt,
            Instant updatedAt,
            Map<String, Object> templateSchema
    ) {
        public static ApplicationDto from(ApplicationEntity a, boolean includeSchema) {
            return from(a, includeSchema, false);
        }

        public static ApplicationDto from(ApplicationEntity a, boolean includeSchema, boolean maskPii) {
            return new ApplicationDto(
                    a.getId(),
                    a.getProtocolNumber(),
                    a.getTemplate().getId(),
                    a.getTemplate().getSlug(),
                    a.getTemplate().getTitle(),
                    a.getTemplate().getCategory(),
                    a.getUserId(),
                    a.getOrganizationId(),
                    a.getAssignedTo(),
                    a.getSlaDueAt(),
                    a.isEscalated(),
                    a.getOptLockVersion(),
                    a.getStatus(),
                    a.getTriagePriority(),
                    a.getApplicantName(),
                    maskPii ? maskAfm(a.getAfm()) : a.getAfm(),
                    maskPii ? maskAmka(a.getAmka()) : a.getAmka(),
                    a.getFormData(),
                    a.getRequiredDocs(),
                    a.getVerifiedDocs(),
                    a.getReviewerNotes(),
                    a.getSubmittedAt(),
                    a.getReviewedAt(),
                    a.getCreatedAt(),
                    a.getUpdatedAt(),
                    includeSchema ? a.getTemplate().getSchema() : null
            );
        }
    }

    public record PageResponse<T>(
            List<T> items,
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {}

    public record ApplicationCommentDto(
            UUID id,
            UUID applicationId,
            UUID authorId,
            String authorName,
            String authorRole,
            boolean internalOnly,
            String body,
            Instant createdAt
    ) {
        public static ApplicationCommentDto from(ApplicationCommentEntity c) {
            return new ApplicationCommentDto(
                    c.getId(), c.getApplicationId(), c.getAuthorId(),
                    c.getAuthorName(), c.getAuthorRole(), c.isInternalOnly(),
                    c.getBody(), c.getCreatedAt()
            );
        }
    }

    public record CreateCommentRequest(
            @NotBlank String body,
            boolean internalOnly
    ) {}

    public record ApplicationDocumentDto(
            UUID id,
            UUID applicationId,
            String docKey,
            String fileName,
            String contentType,
            long sizeBytes,
            String sha256Checksum,
            UUID uploadedBy,
            Instant createdAt
    ) {
        public static ApplicationDocumentDto from(ApplicationDocumentEntity d) {
            return new ApplicationDocumentDto(
                    d.getId(), d.getApplicationId(), d.getDocKey(),
                    d.getFileName(), d.getContentType(), d.getSizeBytes(),
                    d.getSha256Checksum(), d.getUploadedBy(), d.getCreatedAt()
            );
        }
    }

    public record NotificationDto(
            UUID id,
            String title,
            String message,
            String targetType,
            String targetId,
            boolean isRead,
            Instant createdAt
    ) {
        public static NotificationDto from(NotificationEntity n) {
            return new NotificationDto(
                    n.getId(), n.getTitle(), n.getMessage(),
                    n.getTargetType(), n.getTargetId(), n.isRead(), n.getCreatedAt()
            );
        }
    }

    public record PiiRevealDto(
            UUID applicationId,
            String afm,
            String amka
    ) {}

    public record AuditVerificationDto(
            boolean valid,
            long totalEntries,
            String brokenEntryId
    ) {}

    public record DuplicateSummary(
            UUID id,
            ApplicationStatus status,
            String protocolNumber,
            Instant updatedAt
    ) {}

    public record DuplicateCheckResponse(
            boolean exists,
            DuplicateSummary existingApplication
    ) {}

    public record CreateUserRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            @NotBlank String fullName,
            @NotNull UserRole role,
            UUID organizationId
    ) {}

    public record UpdateUserRoleRequest(
            @NotNull UserRole role
    ) {}

    public record AuditLogDto(
            UUID id,
            UUID actorId,
            String actorEmail,
            String actorRole,
            UUID organizationId,
            String action,
            String targetType,
            String targetId,
            Map<String, Object> details,
            String entryHash,
            Instant createdAt
    ) {
        public static AuditLogDto from(AuditLogEntity log) {
            return new AuditLogDto(
                    log.getId(), log.getActorId(), log.getActorEmail(),
                    log.getActorRole(), log.getOrganizationId(),
                    log.getAction(), log.getTargetType(),
                    log.getTargetId(), log.getDetails(),
                    log.getEntryHash(), log.getCreatedAt()
            );
        }
    }

    public record AdminStatsDto(
            long totalApplications,
            long draftCount,
            long submittedCount,
            long underReviewCount,
            long approvedCount,
            long rejectedCount,
            long checkedInCount,
            long publicSectorCount,
            long healthcareCount,
            long totalUsers
    ) {}
}

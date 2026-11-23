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

    public record UserProfileDto(
            UUID id,
            String email,
            String fullName,
            UserRole role,
            String afm,
            String amka,
            Instant createdAt
    ) {
        public static UserProfileDto from(UserEntity u) {
            return new UserProfileDto(
                    u.getId(), u.getEmail(), u.getFullName(),
                    u.getRole(), u.getAfm(), u.getAmka(), u.getCreatedAt()
            );
        }
    }

    public record AuthResponse(String token, UserProfileDto user) {}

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
            Map<String, Object> formData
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

    public record ApplicationDto(
            UUID id,
            String protocolNumber,
            UUID templateId,
            String templateSlug,
            String templateTitle,
            TemplateCategory templateCategory,
            UUID userId,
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
            return new ApplicationDto(
                    a.getId(),
                    a.getProtocolNumber(),
                    a.getTemplate().getId(),
                    a.getTemplate().getSlug(),
                    a.getTemplate().getTitle(),
                    a.getTemplate().getCategory(),
                    a.getUserId(),
                    a.getStatus(),
                    a.getTriagePriority(),
                    a.getApplicantName(),
                    a.getAfm(),
                    a.getAmka(),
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
            @NotNull UserRole role
    ) {}

    public record UpdateUserRoleRequest(
            @NotNull UserRole role
    ) {}

    public record AuditLogDto(
            UUID id,
            UUID actorId,
            String actorEmail,
            String actorRole,
            String action,
            String targetType,
            String targetId,
            Map<String, Object> details,
            Instant createdAt
    ) {
        public static AuditLogDto from(AuditLogEntity log) {
            return new AuditLogDto(
                    log.getId(), log.getActorId(), log.getActorEmail(),
                    log.getActorRole(), log.getAction(), log.getTargetType(),
                    log.getTargetId(), log.getDetails(), log.getCreatedAt()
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

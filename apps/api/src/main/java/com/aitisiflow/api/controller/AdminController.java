package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.*;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.ApplicationRepository;
import com.aitisiflow.api.repository.AuditLogRepository;
import com.aitisiflow.api.repository.OrganizationRepository;
import com.aitisiflow.api.repository.UserRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.security.RefreshTokenService;
import com.aitisiflow.api.service.AuditService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('SYSTEM_ADMIN')")
public class AdminController {

    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final ApplicationRepository applicationRepository;
    private final OrganizationRepository organizationRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final RefreshTokenService refreshTokenService;

    public AdminController(
            UserRepository userRepository,
            AuditLogRepository auditLogRepository,
            ApplicationRepository applicationRepository,
            OrganizationRepository organizationRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService,
            RefreshTokenService refreshTokenService) {
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.applicationRepository = applicationRepository;
        this.organizationRepository = organizationRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
        this.refreshTokenService = refreshTokenService;
    }

    @GetMapping("/organizations")
    public List<OrganizationDto> listOrganizations() {
        return organizationRepository.findAll().stream()
                .map(OrganizationDto::from)
                .toList();
    }

    @PostMapping("/organizations")
    @ResponseStatus(HttpStatus.CREATED)
    public OrganizationDto createOrganization(
            @Valid @RequestBody CreateOrganizationRequest req,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        String code = req.code().trim().toUpperCase();
        if (organizationRepository.findByCode(code).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Organization code already exists: " + code);
        }
        OrganizationEntity org = new OrganizationEntity();
        org.setId(UUID.randomUUID());
        org.setCode(code);
        org.setName(req.name().trim());
        org.setNameEl(req.nameEl().trim());
        org.setType(req.type());
        org.setActive(true);
        OrganizationEntity saved = organizationRepository.save(org);

        auditService.record(
                admin,
                "ORGANIZATION_CREATED",
                "Organization",
                saved.getId().toString(),
                Map.of("code", saved.getCode(), "type", saved.getType().name())
        );
        return OrganizationDto.from(saved);
    }

    @GetMapping("/users")
    public List<UserProfileDto> listUsers() {
        return userRepository.findAll().stream()
                .map(UserProfileDto::from)
                .toList();
    }

    @PostMapping("/users")
    @ResponseStatus(HttpStatus.CREATED)
    public UserProfileDto createUser(
            @Valid @RequestBody CreateUserRequest req,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "User with this email already exists.");
        }

        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName().trim());
        user.setRole(req.role());
        user.setStatus(UserStatus.ACTIVE);
        user.setOrganizationId(req.organizationId());

        UserEntity saved = userRepository.save(user);
        auditService.record(
                admin,
                "USER_CREATED_BY_ADMIN",
                "User",
                saved.getId().toString(),
                Map.of("email", saved.getEmail(), "role", saved.getRole().name())
        );
        return UserProfileDto.from(saved);
    }

    @PatchMapping("/users/{id}/role")
    public UserProfileDto updateUserRole(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserRoleRequest req,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        String oldRole = user.getRole().name();
        user.setRole(req.role());
        UserEntity saved = userRepository.save(user);

        auditService.record(
                admin,
                "USER_ROLE_CHANGED",
                "User",
                saved.getId().toString(),
                Map.of("email", saved.getEmail(), "oldRole", oldRole, "newRole", req.role().name())
        );
        return UserProfileDto.from(saved);
    }

    @PatchMapping("/users/{id}/status")
    public UserProfileDto updateUserStatus(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateUserStatusRequest req,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));

        String oldStatus = user.getStatus().name();
        user.setStatus(req.status());
        if (req.status() == UserStatus.ACTIVE) {
            user.setFailedLoginAttempts(0);
            user.setLockedUntil(null);
        } else {
            refreshTokenService.revokeAllForUser(user.getId());
        }
        UserEntity saved = userRepository.save(user);

        auditService.record(
                admin,
                "USER_STATUS_CHANGED",
                "User",
                saved.getId().toString(),
                Map.of("email", saved.getEmail(), "oldStatus", oldStatus, "newStatus", req.status().name())
        );
        return UserProfileDto.from(saved);
    }

    @PatchMapping("/users/{id}/organization")
    public UserProfileDto updateUserOrganization(
            @PathVariable UUID id,
            @RequestBody UpdateUserOrgRequest req,
            @AuthenticationPrincipal AuthenticatedUser admin) {
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setOrganizationId(req.organizationId());
        UserEntity saved = userRepository.save(user);

        auditService.record(
                admin,
                "USER_ORG_CHANGED",
                "User",
                saved.getId().toString(),
                Map.of("email", saved.getEmail(), "organizationId", String.valueOf(req.organizationId()))
        );
        return UserProfileDto.from(saved);
    }

    @GetMapping("/audit-logs")
    public List<AuditLogDto> getAuditLogs() {
        return auditLogRepository.findTop200ByOrderByCreatedAtDesc().stream()
                .map(AuditLogDto::from)
                .toList();
    }

    @GetMapping("/audit-logs/paged")
    public PageResponse<AuditLogDto> getAuditLogsPaged(
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size) {
        PageRequest pr = PageRequest.of(Math.max(0, page), Math.min(100, Math.max(1, size)));
        Page<AuditLogEntity> result = (q != null && !q.isBlank())
                ? auditLogRepository.findByActionContainingIgnoreCaseOrActorEmailContainingIgnoreCaseOrderByCreatedAtDesc(q.trim(), q.trim(), pr)
                : auditLogRepository.findAllByOrderByCreatedAtDesc(pr);
        List<AuditLogDto> items = result.getContent().stream().map(AuditLogDto::from).toList();
        return new PageResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @GetMapping("/audit-logs/verify")
    public AuditVerificationDto verifyAuditChain() {
        AuditService.ChainVerificationResult res = auditService.verifyChain();
        return new AuditVerificationDto(res.valid(), res.totalEntries(), res.brokenEntryId());
    }

    @GetMapping("/stats")
    public AdminStatsDto getStats() {
        List<ApplicationEntity> all = applicationRepository.findAll();
        return new AdminStatsDto(
                all.size(),
                all.stream().filter(a -> a.getStatus() == ApplicationStatus.DRAFT).count(),
                all.stream().filter(a -> a.getStatus() == ApplicationStatus.SUBMITTED).count(),
                all.stream().filter(a -> a.getStatus() == ApplicationStatus.UNDER_REVIEW).count(),
                all.stream().filter(a -> a.getStatus() == ApplicationStatus.APPROVED).count(),
                all.stream().filter(a -> a.getStatus() == ApplicationStatus.REJECTED).count(),
                all.stream().filter(a -> a.getStatus() == ApplicationStatus.CHECKED_IN).count(),
                all.stream().filter(a -> a.getTemplate().getCategory() == TemplateCategory.PUBLIC_SECTOR).count(),
                all.stream().filter(a -> a.getTemplate().getCategory() == TemplateCategory.HEALTHCARE).count(),
                userRepository.count()
        );
    }
}

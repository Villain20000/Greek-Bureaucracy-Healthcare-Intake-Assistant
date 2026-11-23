package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.ApplicationEntity;
import com.aitisiflow.api.entity.ApplicationStatus;
import com.aitisiflow.api.entity.TemplateCategory;
import com.aitisiflow.api.entity.UserEntity;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.ApplicationRepository;
import com.aitisiflow.api.repository.AuditLogRepository;
import com.aitisiflow.api.repository.UserRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.service.AuditService;
import jakarta.validation.Valid;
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
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public AdminController(
            UserRepository userRepository,
            AuditLogRepository auditLogRepository,
            ApplicationRepository applicationRepository,
            PasswordEncoder passwordEncoder,
            AuditService auditService) {
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.applicationRepository = applicationRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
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

    @GetMapping("/audit-logs")
    public List<AuditLogDto> getAuditLogs() {
        return auditLogRepository.findTop200ByOrderByCreatedAtDesc().stream()
                .map(AuditLogDto::from)
                .toList();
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

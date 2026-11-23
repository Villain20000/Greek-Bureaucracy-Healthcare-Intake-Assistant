package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.UserEntity;
import com.aitisiflow.api.entity.UserRole;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.UserRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.security.JwtService;
import com.aitisiflow.api.service.AuditService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    public AuthController(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AuditService auditService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req) {
        UserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        String token = jwtService.generateToken(user);
        auditService.record(
                new AuthenticatedUser(user),
                "USER_LOGIN",
                "User",
                user.getId().toString(),
                Map.of("role", user.getRole().name())
        );

        return new AuthResponse(token, UserProfileDto.from(user));
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists.");
        }

        UserEntity user = new UserEntity();
        user.setId(UUID.randomUUID());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setFullName(req.fullName().trim());
        user.setRole(UserRole.CITIZEN);
        user.setAfm(req.afm());
        user.setAmka(req.amka());

        UserEntity saved = userRepository.save(user);
        String token = jwtService.generateToken(saved);
        auditService.record(
                new AuthenticatedUser(saved),
                "USER_REGISTERED",
                "User",
                saved.getId().toString(),
                Map.of("role", saved.getRole().name())
        );

        return new AuthResponse(token, UserProfileDto.from(saved));
    }

    @GetMapping("/me")
    public UserProfileDto me(@AuthenticationPrincipal AuthenticatedUser principal) {
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        return UserProfileDto.from(user);
    }

    @PatchMapping("/me/profile")
    public UserProfileDto updateProfile(
            @Valid @RequestBody com.aitisiflow.api.dto.ApiDtos.UpdateProfileRequest req,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setFullName(req.fullName().trim());
        user.setAfm(req.afm() != null && !req.afm().isBlank() ? req.afm().trim() : null);
        user.setAmka(req.amka() != null && !req.amka().isBlank() ? req.amka().trim() : null);
        return UserProfileDto.from(userRepository.save(user));
    }
}

package com.aitisiflow.api.controller;

import com.aitisiflow.api.dto.ApiDtos.*;
import com.aitisiflow.api.entity.UserEntity;
import com.aitisiflow.api.entity.UserRole;
import com.aitisiflow.api.entity.UserStatus;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.ApplicationRepository;
import com.aitisiflow.api.repository.UserRepository;
import com.aitisiflow.api.security.AuthenticatedUser;
import com.aitisiflow.api.security.JwtService;
import com.aitisiflow.api.security.RateLimitService;
import com.aitisiflow.api.security.RefreshTokenService;
import com.aitisiflow.api.service.AuditService;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public static final String REFRESH_COOKIE_NAME = "aitisiflow_refresh";

    private final UserRepository userRepository;
    private final ApplicationRepository applicationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final RefreshTokenService refreshTokenService;
    private final RateLimitService rateLimitService;
    private final AuditService auditService;
    private final int maxFailedAttempts;
    private final int lockoutMinutes;

    public AuthController(
            UserRepository userRepository,
            ApplicationRepository applicationRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            RefreshTokenService refreshTokenService,
            RateLimitService rateLimitService,
            AuditService auditService,
            @Value("${aitisiflow.security.max-failed-attempts:5}") int maxFailedAttempts,
            @Value("${aitisiflow.security.lockout-minutes:15}") int lockoutMinutes) {
        this.userRepository = userRepository;
        this.applicationRepository = applicationRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.refreshTokenService = refreshTokenService;
        this.rateLimitService = rateLimitService;
        this.auditService = auditService;
        this.maxFailedAttempts = maxFailedAttempts;
        this.lockoutMinutes = lockoutMinutes;
    }

    @PostMapping("/login")
    public AuthResponse login(
            @Valid @RequestBody LoginRequest req,
            HttpServletRequest request,
            HttpServletResponse response) {
        String ip = extractClientIp(request);
        rateLimitService.checkAuthRateLimit("login:" + ip);

        UserEntity user = userRepository.findByEmailIgnoreCase(req.email().trim())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password."));

        if (user.getStatus() == UserStatus.SUSPENDED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Your account has been suspended. Contact an administrator.");
        }

        if (user.getLockedUntil() != null && user.getLockedUntil().isAfter(Instant.now())) {
            throw new ApiException(HttpStatus.LOCKED, "Account temporarily locked due to failed login attempts. Try again later.");
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= maxFailedAttempts) {
                user.setStatus(UserStatus.LOCKED);
                user.setLockedUntil(Instant.now().plus(lockoutMinutes, ChronoUnit.MINUTES));
                userRepository.save(user);
                auditService.record(
                        new AuthenticatedUser(user),
                        "USER_LOCKED",
                        "User",
                        user.getId().toString(),
                        Map.of("attempts", attempts, "ip", ip)
                );
                throw new ApiException(HttpStatus.LOCKED, "Account locked for " + lockoutMinutes + " minutes due to repeated failed attempts.");
            }
            userRepository.save(user);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password.");
        }

        user.setFailedLoginAttempts(0);
        user.setLockedUntil(null);
        if (user.getStatus() == UserStatus.LOCKED) {
            user.setStatus(UserStatus.ACTIVE);
        }
        user.setLastLoginAt(Instant.now());
        UserEntity saved = userRepository.save(user);

        String accessToken = jwtService.generateToken(saved);
        String refreshToken = refreshTokenService.issueRefreshToken(
                saved.getId(),
                request.getHeader("User-Agent"),
                ip
        );
        attachRefreshCookie(response, refreshToken, refreshTokenService.getRefreshExpirationSeconds());

        auditService.record(
                new AuthenticatedUser(saved),
                "USER_LOGIN",
                "User",
                saved.getId().toString(),
                Map.of("role", saved.getRole().name(), "ip", ip)
        );

        return new AuthResponse(accessToken, refreshToken, jwtService.getExpirationSeconds(), UserProfileDto.from(saved));
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(
            @Valid @RequestBody RegisterRequest req,
            HttpServletRequest request,
            HttpServletResponse response) {
        String ip = extractClientIp(request);
        rateLimitService.checkAuthRateLimit("register:" + ip);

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
        user.setStatus(UserStatus.ACTIVE);
        user.setAfm(req.afm());
        user.setAmka(req.amka());
        user.setLastLoginAt(Instant.now());

        UserEntity saved = userRepository.save(user);
        String accessToken = jwtService.generateToken(saved);
        String refreshToken = refreshTokenService.issueRefreshToken(
                saved.getId(),
                request.getHeader("User-Agent"),
                ip
        );
        attachRefreshCookie(response, refreshToken, refreshTokenService.getRefreshExpirationSeconds());

        auditService.record(
                new AuthenticatedUser(saved),
                "USER_REGISTERED",
                "User",
                saved.getId().toString(),
                Map.of("role", saved.getRole().name())
        );

        return new AuthResponse(accessToken, refreshToken, jwtService.getExpirationSeconds(), UserProfileDto.from(saved));
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(
            @RequestBody(required = false) RefreshRequest body,
            HttpServletRequest request,
            HttpServletResponse response) {
        String ip = extractClientIp(request);
        rateLimitService.checkAuthRateLimit("refresh:" + ip);

        String rawRefreshToken = resolveRefreshToken(body, request);
        RefreshTokenService.RotationResult rotated = refreshTokenService.rotateRefreshToken(
                rawRefreshToken,
                request.getHeader("User-Agent"),
                ip
        );

        UserEntity user = rotated.user();
        String newAccessToken = jwtService.generateToken(user);
        attachRefreshCookie(response, rotated.rawRefreshToken(), refreshTokenService.getRefreshExpirationSeconds());

        return new AuthResponse(
                newAccessToken,
                rotated.rawRefreshToken(),
                jwtService.getExpirationSeconds(),
                UserProfileDto.from(user)
        );
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(
            @RequestBody(required = false) RefreshRequest body,
            @AuthenticationPrincipal AuthenticatedUser principal,
            HttpServletRequest request,
            HttpServletResponse response) {
        String rawRefreshToken = resolveRefreshToken(body, request);
        refreshTokenService.revokeToken(rawRefreshToken);
        attachRefreshCookie(response, "", 0);

        if (principal != null) {
            auditService.record(
                    principal,
                    "USER_LOGOUT",
                    "User",
                    principal.getId().toString(),
                    Map.of()
            );
        }
    }

    @GetMapping("/me")
    public UserProfileDto me(@AuthenticationPrincipal AuthenticatedUser principal) {
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        return UserProfileDto.from(user);
    }

    @PatchMapping("/me/profile")
    public UserProfileDto updateProfile(
            @Valid @RequestBody UpdateProfileRequest req,
            @AuthenticationPrincipal AuthenticatedUser principal) {
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        user.setFullName(req.fullName().trim());
        user.setAfm(req.afm() != null && !req.afm().isBlank() ? req.afm().trim() : null);
        user.setAmka(req.amka() != null && !req.amka().isBlank() ? req.amka().trim() : null);
        return UserProfileDto.from(userRepository.save(user));
    }

    @GetMapping("/me/export")
    public Map<String, Object> exportMyData(@AuthenticationPrincipal AuthenticatedUser principal) {
        UserEntity user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found."));
        var apps = applicationRepository.findByUserIdOrderByUpdatedAtDesc(user.getId())
                .stream()
                .map(a -> ApplicationDto.from(a, false))
                .toList();
        auditService.record(
                principal,
                "GDPR_DATA_EXPORTED",
                "User",
                user.getId().toString(),
                Map.of("applicationCount", apps.size())
        );
        return Map.of(
                "exportedAt", Instant.now().toString(),
                "profile", UserProfileDto.from(user),
                "applications", apps
        );
    }

    private void attachRefreshCookie(HttpServletResponse response, String value, long maxAgeSeconds) {
        ResponseCookie cookie = ResponseCookie.from(REFRESH_COOKIE_NAME, value)
                .httpOnly(true)
                .sameSite("Strict")
                .path("/api/auth")
                .maxAge(maxAgeSeconds)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    private static String resolveRefreshToken(RefreshRequest body, HttpServletRequest request) {
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if (REFRESH_COOKIE_NAME.equals(cookie.getName()) && cookie.getValue() != null && !cookie.getValue().isBlank()) {
                    return cookie.getValue();
                }
            }
        }
        return body != null ? body.refreshToken() : null;
    }

    private static String extractClientIp(HttpServletRequest request) {
        String forwarded = request.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}

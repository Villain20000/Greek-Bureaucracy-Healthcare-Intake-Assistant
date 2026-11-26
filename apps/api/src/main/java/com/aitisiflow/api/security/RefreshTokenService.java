package com.aitisiflow.api.security;

import com.aitisiflow.api.entity.RefreshTokenEntity;
import com.aitisiflow.api.entity.UserEntity;
import com.aitisiflow.api.entity.UserStatus;
import com.aitisiflow.api.exception.ApiException;
import com.aitisiflow.api.repository.RefreshTokenRepository;
import com.aitisiflow.api.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

@Service
public class RefreshTokenService {

    public record RotationResult(UserEntity user, String rawRefreshToken) {}

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final RefreshTokenRepository refreshTokenRepository;
    private final UserRepository userRepository;
    private final long refreshExpirationMs;

    public RefreshTokenService(
            RefreshTokenRepository refreshTokenRepository,
            UserRepository userRepository,
            @Value("${aitisiflow.jwt.refresh-expiration-ms}") long refreshExpirationMs) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.userRepository = userRepository;
        this.refreshExpirationMs = refreshExpirationMs;
    }

    @Transactional
    public String issueRefreshToken(UUID userId, String userAgent, String ipAddress) {
        String rawToken = generateOpaqueToken();
        RefreshTokenEntity entity = new RefreshTokenEntity();
        entity.setId(UUID.randomUUID());
        entity.setUserId(userId);
        entity.setTokenHash(sha256Hex(rawToken));
        entity.setExpiresAt(Instant.now().plusMillis(refreshExpirationMs));
        entity.setUserAgent(truncate(userAgent, 255));
        entity.setIpAddress(truncate(ipAddress, 64));
        refreshTokenRepository.save(entity);
        return rawToken;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public RotationResult rotateRefreshToken(String rawToken, String userAgent, String ipAddress) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Missing refresh token.");
        }

        String hash = sha256Hex(rawToken);
        RefreshTokenEntity existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "Invalid refresh token."));

        // Reuse detection: if an already-revoked token is replayed, revoke all active tokens for the user
        if (existing.isRevoked()) {
            refreshTokenRepository.revokeAllActiveByUserId(existing.getUserId(), Instant.now());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token reuse detected. Please sign in again.");
        }

        if (existing.isExpired()) {
            existing.setRevokedAt(Instant.now());
            refreshTokenRepository.save(existing);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Refresh token has expired.");
        }

        UserEntity user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "User not found."));

        if (user.getStatus() == UserStatus.SUSPENDED) {
            refreshTokenRepository.revokeAllActiveByUserId(user.getId(), Instant.now());
            throw new ApiException(HttpStatus.FORBIDDEN, "Account is suspended.");
        }

        String newRawToken = generateOpaqueToken();
        String newHash = sha256Hex(newRawToken);

        existing.setRevokedAt(Instant.now());
        existing.setReplacedByTokenHash(newHash);
        refreshTokenRepository.save(existing);

        RefreshTokenEntity replacement = new RefreshTokenEntity();
        replacement.setId(UUID.randomUUID());
        replacement.setUserId(user.getId());
        replacement.setTokenHash(newHash);
        replacement.setExpiresAt(Instant.now().plusMillis(refreshExpirationMs));
        replacement.setUserAgent(truncate(userAgent, 255));
        replacement.setIpAddress(truncate(ipAddress, 64));
        refreshTokenRepository.save(replacement);

        return new RotationResult(user, newRawToken);
    }

    @Transactional
    public void revokeToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        refreshTokenRepository.findByTokenHash(sha256Hex(rawToken)).ifPresent(token -> {
            if (!token.isRevoked()) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    @Transactional
    public void revokeAllForUser(UUID userId) {
        refreshTokenRepository.revokeAllActiveByUserId(userId, Instant.now());
    }

    public long getRefreshExpirationSeconds() {
        return Math.max(1L, refreshExpirationMs / 1000L);
    }

    private static String generateOpaqueToken() {
        byte[] bytes = new byte[48];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashed = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashed);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 not available", e);
        }
    }

    private static String truncate(String value, int maxLen) {
        if (value == null) return null;
        return value.length() <= maxLen ? value : value.substring(0, maxLen);
    }
}

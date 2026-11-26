# Security, RBAC & GDPR Compliance

## 1. Authentication & Session Lifecycle

- **Access Token**: Short-lived HMAC-SHA JWT (`15 minutes` default via `JWT_EXPIRATION_MS=900000`) containing `sub`, `email`, `role`, `fullName`, and `orgId`.
- **Refresh Token**: 48-byte cryptographically random opaque token (`7 days` default), stored as a SHA-256 hash in `refresh_tokens` and delivered as an `HttpOnly; SameSite=Strict; Path=/api/auth` cookie (plus JSON field for API clients).
- **Rotation & Reuse Detection**: Every `/api/auth/refresh` call revokes the presented token and issues a replacement. If a previously revoked token is replayed, `RefreshTokenService` revokes **all** active refresh tokens for that user (`noRollbackFor = ApiException.class`) and returns `401 Unauthorized`.
- **Brute-Force & Rate Limiting**:
  - `RateLimitService` (Bucket4j) throttles `/api/auth/login`, `/register`, and `/refresh` per client IP (`429 Too Many Requests`).
  - 5 consecutive failed logins lock the account for 15 minutes (`423 Locked`) and emit `USER_LOCKED`. Admins can unlock or suspend users via `PATCH /api/admin/users/{id}/status`.

## 2. RBAC & Tenant Isolation Matrix

| Endpoint Group | `CITIZEN` | `DYPA_OFFICER` | `CLINIC_STAFF` | `SCHEMA_ARCHITECT` | `SYSTEM_ADMIN` |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/applications` (own) | Read/Write | — | — | — | Read/Write |
| `/api/applications/paged` | Own only | `PUBLIC_SECTOR` (tenant, non-draft) | `HEALTHCARE` (tenant) | Forbidden | All |
| `/api/applications/{id}/dypa-review` | Forbidden | `PUBLIC_SECTOR` (tenant) | Forbidden | Forbidden | Forbidden |
| `/api/applications/{id}/clinic-triage` | Forbidden | Forbidden | `HEALTHCARE` (tenant) | Forbidden | Forbidden |
| `/api/templates/all`, `/studio` | Forbidden | Forbidden | Forbidden | Read/Write | Read/Write |
| `/api/admin/**`, `/actuator/**` | Forbidden | Forbidden | Forbidden | Forbidden | Full Access |

## 3. PII Protection & Tamper-Evident Audit Chain

- **PII Masking**: Queue responses mask `afm` (`*****0045`) and `amka` (`*******0126`). Full values are retrieved via `GET /api/applications/{id}/pii`, which records a `PII_ACCESSED` audit entry.
- **Hash-Chained Audit Logs**: `AuditService` computes a SHA-256 `entry_hash` over `prevHash | id | actorEmail | actorRole | action | targetType | targetId | createdAt`. Admins can verify the entire chain via `GET /api/admin/audit-logs/verify`.
- **GDPR Data Subject Rights**: Authenticated users can download their full profile and application history via `GET /api/auth/me/export` (audited as `GDPR_DATA_EXPORTED`).

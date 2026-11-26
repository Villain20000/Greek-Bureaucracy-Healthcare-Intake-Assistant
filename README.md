# AitisiFlow Enterprise — Greek Public-Sector & Healthcare Intake Platform

**AitisiFlow** is a multi-tenant, enterprise-grade intake and workflow platform for Greek public-sector applications (e.g., **DYPA Employment Subsidy**) and **Healthcare Clinic Patient Intake**, built with a JSON-schema-driven wizard, Greek identity validation (`AFM`, `AMKA`, phone), tamper-evident audit logging, and GDPR compliance.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Shared Engine** (`packages/shared`) | TypeScript (`@aitisiflow/shared`): strict schema types, AFM/AMKA/Greek phone validators, conditional rule & document checklist engine |
| **Backend API** (`apps/api`) | Java 17 + Spring Boot 3.4 + Spring Security (15m Access JWT + rotating Refresh Tokens) + Spring Data JPA + Flyway (`V1`–`V5`) + PostgreSQL 15 + Actuator/Prometheus + OpenAPI 3 + Bucket4j |
| **Frontend Web** (`apps/web`) | Angular 19 (Standalone, Signals, `OnPush`, Reactive Forms) + Tailwind CSS + Bilingual `EN`/`EL` i18n + Auto-refresh & RFC 7807 Error Toasts |
| **Infrastructure** | Docker Compose (`postgres`, `minio`, `fullstack` API & Nginx Web containers) + GitHub Actions CI |

---

## Enterprise Capabilities

1. **Multi-Tenant Organizations**: Strict tenant isolation across `PUBLIC_SECTOR`, `HEALTHCARE`, and `PLATFORM` organizations (`DYPA-ATH`, `CLINIC-EVG`, `PLATFORM-HQ`).
2. **Enterprise Auth & Account Lifecycle**:
   - 15-minute Access JWT + 7-day opaque Refresh Token with SHA-256 storage, rotation, and **reuse detection** (revokes all active user tokens on replay).
   - 5-attempt failed-login lockout (`423 Locked`), Bucket4j IP rate limiting, and admin Suspend / Activate / Unlock controls.
3. **Workflow Engine & Document Storage**:
   - Server-side paginated & searchable queues (`/api/applications/paged`), `@Version` optimistic locking (`409 Conflict`), queue claiming (`/claim`), SLA deadlines (`48h` DYPA / `4h` Healthcare) with scheduled escalation, and internal/citizen case comments.
   - Real document upload/download (`/api/applications/{id}/documents`) with MIME/size validation and SHA-256 checksums.
4. **Compliance, Privacy & Audit Integrity**:
   - Masked `AFM`/`AMKA` in queue listings + audited `/api/applications/{id}/pii` reveal (`PII_ACCESSED`).
   - Tamper-evident **SHA-256 hash-chained** `audit_logs` with `GET /api/admin/audit-logs/verify`.
   - GDPR Data Subject export (`GET /api/auth/me/export`).
5. **Observability & Bilingual UX**:
   - Spring Actuator (`/actuator/health/liveness`, `/readiness`, `/prometheus`), Swagger UI (`/swagger-ui.html`), `X-Request-Id` MDC correlation, and RFC 7807 `ProblemDetail` errors.
   - Bilingual `EN`/`EL` switcher and in-app notification center.

---

## 5 RBAC Roles & Demo Accounts

| Role | Email | Workspace & Capabilities |
| :--- | :--- | :--- |
| **`CITIZEN`** | `citizen@aitisiflow.gr` | Guided DYPA & Healthcare wizards, document uploads, `GR-2026-XXXXX` protocol receipts, notifications, GDPR export |
| **`DYPA_OFFICER`** | `dypa@aitisiflow.gr` | Tenant-scoped `PUBLIC_SECTOR` queue, claim & review, PII reveal, batch approve |
| **`CLINIC_STAFF`** | `clinic@aitisiflow.gr` | Tenant-scoped `HEALTHCARE` triage desk, allergy alerts, vitals recording, walk-in intake |
| **`SCHEMA_ARCHITECT`** | `architect@aitisiflow.gr` | Template Studio: live JSON Schema editor, real-time preview, versioning & activation toggles |
| **`SYSTEM_ADMIN`** | `admin@aitisiflow.gr` | Admin & Audit Console: user/role/status & tenant management, SHA-256 audit chain verification, KPIs |

**Demo Password**: `AitisiFlow2026!` *(or use the 1-Click Demo Role Cards on `/login`)*

---

## Quick Start

### Option A: Local Development
```bash
# 1. Start PostgreSQL & MinIO
docker compose up -d postgres minio

# 2. Install dependencies & build shared package
npm install
npm run build:shared

# 3. Start Spring Boot API (http://localhost:8080, Swagger: /swagger-ui.html)
npm run start:api

# 4. Start Angular Frontend (http://localhost:4200)
npm run start:web
```

### Option B: Full-Stack Docker Compose
```bash
docker compose --profile fullstack up --build -d
```

---

## Running Automated Test Suites

```bash
# 1. Shared TypeScript validators & conditional engine (node --test)
npm run test:shared

# 2. Spring Boot unit & MockMvc integration tests (JUnit 5)
npm run test:api

# 3. Angular unit tests (Karma + ChromeHeadless)
npm run test:web

# 4. Full monorepo test & production build
npm run test && npm run build
```

---

## Documentation

- [System Architecture & Data Model](docs/ARCHITECTURE.md)
- [Security, RBAC & GDPR Compliance](docs/SECURITY_AND_COMPLIANCE.md)
- [Deployment, Observability & CI/CD](docs/DEPLOYMENT.md)

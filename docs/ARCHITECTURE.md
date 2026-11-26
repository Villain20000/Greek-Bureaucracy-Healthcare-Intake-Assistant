# System Architecture & Data Model

## 1. Monorepo Structure

```text
Greek-Bureaucracy-Healthcare-Intake-Assistant/
├── packages/shared/          # @aitisiflow/shared — TS types, Greek validators, condition rule engine
├── apps/api/                 # Spring Boot 3.4 REST API, Flyway migrations, JPA, Security
├── apps/web/                 # Angular 19 SPA (Standalone, Signals, OnPush, Tailwind CSS)
├── docs/                     # Enterprise architecture, security, and deployment guides
├── docker-compose.yml        # Postgres 15, MinIO, and optional fullstack API + Web containers
└── .github/workflows/ci.yml  # GitHub Actions CI pipeline
```

## 2. Database Schema (Flyway Migrations)

Flyway manages PostgreSQL schema evolution in `apps/api/src/main/resources/db/migration/`:

| Migration | Summary |
| :--- | :--- |
| `V1__init_schema.sql` | Core `users`, `form_templates`, `applications`, `protocol_sequences`, `audit_logs` |
| `V2__enterprise_auth_and_observability.sql` | User lifecycle (`status`, `failed_login_attempts`, `locked_until`, `last_login_at`) and `refresh_tokens` |
| `V3__organizations.sql` | Multi-tenant `organizations` table and `organization_id` FKs across users, templates, applications, audit logs |
| `V4__workflow_and_documents.sql` | `@Version` (`opt_lock_version`), `assigned_to`, `sla_due_at`, `escalated`, `application_comments`, `application_documents` |
| `V5__compliance_audit_chain_and_notifications.sql` | SHA-256 `prev_hash` / `entry_hash` on `audit_logs` and `notifications` table |

## 3. Multi-Tenancy Model

- Organizations have `type`: `PUBLIC_SECTOR`, `HEALTHCARE`, or `PLATFORM`.
- `DYPA_OFFICER` and `CLINIC_STAFF` users belong to a specific organization (`organization_id` embedded in the JWT `orgId` claim).
- `ApplicationService` enforces tenant isolation on all reads, queue queries (`/api/applications/paged`), claims, reviews, triage, and document downloads.
- `SYSTEM_ADMIN` operates at the `PLATFORM` level across all tenants.

## 4. Application Workflow & SLA Lifecycle

```text
DRAFT ──(submit)──▶ SUBMITTED ──(claim)──▶ UNDER_REVIEW ──┬──▶ APPROVED
                       │                                  ├──▶ REJECTED
                       │                                  └──▶ NEEDS_CORRECTION ──(resubmit)──▶ SUBMITTED
                       └──(clinic triage)──▶ CHECKED_IN
```

- **Protocol Numbers**: Generated atomically via `ProtocolNumberService` (`GR-YYYY-NNNNN`).
- **Optimistic Locking**: `opt_lock_version` (`@Version`) prevents concurrent overwrites (`409 Conflict` via `GlobalExceptionHandler`).
- **SLA Monitoring**: `SlaMonitorService` runs on a 5-minute schedule (`@Scheduled`), flagging overdue `SUBMITTED` / `UNDER_REVIEW` applications as `escalated = true` and recording `APPLICATION_SLA_BREACHED` in `audit_logs`.

# AitisiFlow — Greek Public-Sector & Healthcare Intake Platform

**AitisiFlow** transforms complex Greek public-sector applications (e.g., **DYPA Employment Subsidy**) and **Healthcare Clinic Patient Intake** forms into a modern, guided, JSON-schema-driven wizard inspired by `gov.gr` meets Stripe/Linear.

---

## Architecture & Tech Stack

- **Monorepo**:
  - `packages/shared` (`@aitisiflow/shared`): Strict TypeScript schema types, Greek validators (AFM, AMKA, Greek Phone), and conditional logic / document checklist rule engine.
  - `apps/api`: **Java 17 + Spring Boot 3.4 + Spring Security (Stateless JWT) + Spring Data JPA + Flyway + PostgreSQL 15**.
  - `apps/web`: **Angular 19** (100% Standalone components, Signals, `@if`/`@for`, `OnPush`, Reactive Forms) + **Tailwind CSS**.

---

## 5 RBAC Roles & Unique Features

| Role | Email | Unique Workspace & Capabilities |
| :--- | :--- | :--- |
| **`CITIZEN`** | `citizen@aitisiflow.gr` | Guided DYPA & Healthcare wizards, auto-save drafts, live document checklist, `GR-2026-XXXXX` protocol generation, `@media print` & JSON export |
| **`DYPA_OFFICER`** | `dypa@aitisiflow.gr` | `PUBLIC_SECTOR` review queue (no healthcare access), per-document certificate verification, Approve / Reject / Return for Correction |
| **`CLINIC_STAFF`** | `clinic@aitisiflow.gr` | `HEALTHCARE` triage desk (no DYPA access), highlighted allergy/medication alerts, triage priority (`ROUTINE`/`PRIORITY`/`URGENT`), walk-in intake |
| **`SCHEMA_ARCHITECT`** | `architect@aitisiflow.gr` | **Template Studio**: live JSON Schema editor, real-time structure preview, template versioning & activation toggles |
| **`SYSTEM_ADMIN`** | `admin@aitisiflow.gr` | **Admin & Audit Console**: user/role management, immutable security audit log, and platform KPIs |

**Demo Password for all 5 accounts**: `AitisiFlow2026!` *(or use the 1-Click Demo Role Cards on `/login`)*

---

## Quick Start

### 1. Start PostgreSQL (One Command)
```bash
docker compose up -d
```

### 2. Install & Build Shared Package
```bash
npm install
npm run build:shared
```

### 3. Start the Java Spring Boot API (`http://localhost:8080`)
Flyway will automatically create the schema and `DataSeeder` will seed the 2 Greek templates, 5 role accounts, and sample applications.
```bash
npm run start:api
```

### 4. Start the Angular Frontend (`http://localhost:4200`)
```bash
npm run start:web
```

---

## Running Automated Tests

```bash
# Shared TypeScript validators & conditional engine (node --test)
npm run test:shared

# Java Spring Boot unit & MockMvc RBAC integration tests (JUnit 5)
npm run test:api

# Angular production build
npm run build:web
```

---

## Valid Test Greek IDs (for Form Testing)

| Type | Valid Test Numbers | Notes |
| :--- | :--- | :--- |
| **AFM** (9-digit weighted mod-11) | `090000045`, `123456783` | `000000000` is rejected |
| **AMKA** (11-digit `DDMMYY` + Luhn) | `15048500126`, `29020000013` | `29020000013` tests leap-year Feb 29, 2000 |
| **Greek Phone** | `+30 6944 123 456`, `2101234567` | Supports `+30` / `0030` mobile (`69...`) & landline (`2...`) |

# Deployment, Observability & CI/CD

## 1. Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/aitisiflow` | PostgreSQL JDBC URL |
| `DB_USER` / `DB_PASSWORD` | `aitisiflow` / `aitisiflow_dev_secret` | Database credentials |
| `JWT_SECRET` | *(dev fallback)* | **Required in prod**: 32+ byte HMAC secret |
| `JWT_EXPIRATION_MS` | `900000` (15m) | Access JWT lifetime |
| `JWT_REFRESH_EXPIRATION_MS` | `604800000` (7d) | Refresh token lifetime |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` | Comma-separated allowed origins |
| `MAX_FAILED_ATTEMPTS` | `5` | Failed logins before account lockout |
| `LOCKOUT_MINUTES` | `15` | Lockout duration |
| `AUTH_RATE_LIMIT_PER_MINUTE` | `30` | Bucket4j auth requests/minute per IP |

## 2. Containerized Deployment

Production multi-stage Dockerfiles are provided for both services:
- `apps/api/Dockerfile`: Maven build -> Eclipse Temurin 17 JRE Alpine (non-root `appuser`, Actuator liveness `HEALTHCHECK`).
- `apps/web/Dockerfile`: Node 22 workspace build -> Nginx 1.27 Alpine with `apps/web/nginx.conf` (`/api/` reverse proxy, `15M` upload limit).

```bash
# Start full stack (Postgres + MinIO + API + Web)
docker compose --profile fullstack up --build -d
```

## 3. Observability & Error Contracts

- **Health Probes**: `GET /actuator/health/liveness` and `GET /actuator/health/readiness` (public for orchestrators).
- **Metrics**: `GET /actuator/prometheus` and `GET /actuator/metrics` (restricted to `SYSTEM_ADMIN`).
- **API Docs**: `GET /swagger-ui.html` and `GET /v3/api-docs`.
- **Correlation & Errors**: Every request receives an `X-Request-Id` header (propagated to SLF4J MDC `requestId`). Errors follow **RFC 7807 `ProblemDetail`** with `traceId`, `timestamp`, and `fieldErrors`.

## 4. CI/CD Pipeline

`.github/workflows/ci.yml` runs on every push/PR to `main`/`master`:
1. `shared-and-web`: `npm ci`, `npm run test:shared`, `npm run build:web`.
2. `api`: `mvn -f apps/api/pom.xml test -B`.

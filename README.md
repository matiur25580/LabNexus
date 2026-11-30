# LabNexus

**Laboratory Information & Research Operations Management Platform**

LabNexus is designed for clinical, academic, industrial and research laboratories coordinating samples, tests, experiments, equipment, inventory, quality checks and result traceability.

## Milestone 1 — Enterprise foundation

- npm workspaces and shared TypeScript configuration
- React + TypeScript + Vite laboratory operations dashboard shell
- Express + TypeScript API with versioned routing and consistent error envelopes
- MongoDB/Mongoose connection configuration
- Zod environment validation
- Helmet, explicit CORS allow-list, bounded JSON parsing and disabled Express fingerprint
- API health, unknown-route and malformed-JSON tests
- Dockerfiles, Docker Compose and GitHub Actions CI

## Repository layout

```text
apps/
  api/       Express API, configuration and tests
  web/       React/Vite application
.github/
  workflows/ci.yml
docker-compose.yml
```

## Local development

Requirements: Node.js 20.11+ and npm 10.2+.

```bash
cp .env.example .env
npm install
npm run dev
```

Web app: http://localhost:5173  
API health: http://localhost:4000/api/v1/health

Start MongoDB locally or use `docker compose up --build`.

## Validation

```bash
npm run typecheck
npm test
npm run build
```

## Security, scientific and regulatory boundaries

The dashboard uses fictional sample and workload data only. Do not enter real specimens, patient data, research-confidential material or reportable results. This foundation does **not** implement authentication, organization/lab membership, RBAC, chain of custody, controlled method versioning, result review/approval, immutable audit history, retention controls, instrument integrations, validated electronic records compliance or diagnostic decision support.

No instrument connectivity, calibration validity, analytical method validation, clinical/diagnostic conclusion, regulatory certification or GxP compliance is claimed. These require separately designed, validated and independently reviewed milestones before operational use.

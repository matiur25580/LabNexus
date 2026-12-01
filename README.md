# LabNexus

**Laboratory Information & Research Operations Management Platform**

LabNexus is designed for clinical, academic, industrial and research laboratories coordinating samples, tests, experiments, equipment, inventory, quality checks and result traceability.

## Milestone 1 — Enterprise foundation

- npm workspaces and shared TypeScript configuration
- React + TypeScript + Vite laboratory operations dashboard shell
- Express + TypeScript API with versioned routing and consistent error envelopes
- MongoDB/Mongoose connection configuration and Zod environment validation
- Helmet, explicit CORS allow-list, bounded JSON parsing and disabled Express fingerprint
- API health, unknown-route and malformed-JSON tests
- Dockerfiles, Docker Compose and GitHub Actions CI

## Milestone 2 — Identity & laboratory tenant access

- Individual account registration and login with bcrypt password hashing
- Short-lived HS256 access JWTs validated for signature, issuer, audience and expiry
- Opaque refresh tokens stored only as SHA-256 digests, delivered through HttpOnly cookies, rotated on use and revoked on logout
- Refresh-token reuse detection with session-family revocation
- User, organization, membership and refresh-session Mongoose models with unique/supporting indexes
- Server-derived active organization membership and centralized role-to-permission checks
- Organization creation, member listing/addition and suspension with last-active-owner protection
- React sign-in/registration, session bootstrap, organization creation/chooser and sign-out
- Auth endpoint rate limiting, trusted-Origin checks for cookie operations and safe error responses

## Repository layout

```text
apps/
  api/       Express API, models, auth and organization routes, tests
  web/       React/Vite application and authentication shell
docs/        Milestone plan and API/security documentation
.github/
  workflows/ci.yml
docker-compose.yml
```

## Local development

Requirements: Node.js 20.11+ and npm 10.2+.

```bash
cp .env.example .env
# Set AUTH_ACCESS_TOKEN_SECRET to a random value of at least 48 characters for production.
npm install
docker compose up -d mongo
npm run dev
```

Web app: http://localhost:5173  
API health: http://localhost:4000/api/v1/health

Run validation:

```bash
npm run typecheck
npm test
npm run build
```

The integration tests require a reachable MongoDB instance; CI provisions MongoDB 7 as a service.

## Security and laboratory-use boundaries

Access tokens are held in frontend memory, not localStorage. Refresh credentials use HttpOnly cookies with strict SameSite policy and production Secure cookies. Organization and role authority is derived from persisted membership, never from client-supplied organization IDs or role claims.

Member addition currently supports already registered active users only; invitation email delivery and owner transfer are not implemented. SSO, MFA, controlled method versioning, test orders, result entry/approval, immutable audit history, retention controls, instrument integrations and validated electronic records compliance remain future work. Milestone 3 adds site-scoped access, equipment metadata, sample accessioning and append-only sample custody events.

The dashboard still contains fictional sample and workload data. Do not enter real specimens, patient data, research-confidential material or reportable results. This repository does not claim validated LIMS operation, GxP compliance, clinical/diagnostic suitability or regulatory certification.

## Milestone 3 — Laboratory sites, equipment & sample accessioning

- Organization-owned laboratory sites with explicit site-level user permission grants.
- Site-scoped equipment register with operational status and calibration date validation.
- Sample accession records with unique organization accession numbers, source, receiving condition, priority and controlled lifecycle transitions.
- Automatic receipt custody event plus append-only custody event history.
- Site-level access isolation is enforced independently from organization membership and role.
- React workspace supports site selection, equipment registration, sample accessioning, custody history and site-grant assignment.

See [Milestone 3 documentation](docs/milestone-3-sites-sample-accessioning.md). Use fictional sample data only; no patient identifiers, diagnostic results, instrument connectivity or regulatory validation is included.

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

## Milestone 3 — Lab sites, sample accessioning & custody

- Organization-scoped laboratory sites with unique site codes and active/inactive lifecycle.
- Sample accession registry with organization-unique accession numbers, site binding, sample type, source, collection/receipt metadata, condition and lifecycle status.
- Every sample must reference an active site in the authenticated organization; tenant identity is derived from persisted membership.
- Append-only custody events record receipt, transfer, check-in, aliquoting and disposal with sequence, actor, timestamp, location and optional note.
- Transfer validates an active organization custodian; current custodian must initiate the transfer. Disposed samples reject further custody events.
- Role permissions distinguish site administration, sample read, sample management and custody actions.
- Search, pagination, sample detail, custody history and an authenticated React operations workspace.

See [Milestone 3 implementation notes](docs/milestone-3-lab-sites-samples-custody.md).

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

Member addition currently supports already registered active users only; invitation email delivery and owner transfer are not implemented. SSO, MFA, multi-analyte method panels, post-approval result amendments, retention controls, instrument integrations and validated electronic records compliance remain future work. Milestone 4 adds immutable controlled method versions, test orders, result submission, independent maker-checker review and append-only workflow events.

The dashboard still contains fictional sample and workload data. Do not enter real specimens, patient data, research-confidential material or reportable results. This repository does not claim validated LIMS operation, GxP compliance, clinical/diagnostic suitability or regulatory certification.

## Milestone 4 — Controlled methods, test orders & result review

- Organization-scoped, immutable controlled method versions with separate reviewer publication.
- Test orders link a registered sample to an active lab site and the latest published compatible method version.
- Technicians submit immutable, versioned numeric/text/qualitative results; numeric range checks are calculated server-side.
- Independent maker-checker approval prevents the submitter from approving their own result.
- Rejected results require a note and allow a new version; approved results complete the order and update sample lifecycle state.
- Append-only workflow events record method publication, order execution and result review decisions.

See [Milestone 4 implementation notes](docs/milestone-4-controlled-methods-results-review.md). This remains an engineering preview, not a validated LIMS or clinical diagnostic system.

## Milestone 5 — Instrument registry & calibration governance

- Tenant/site-scoped instrument register with unique asset tags and serial numbers.
- Calibration submissions include reference standard, result, date, next due date and certificate metadata.
- Independent calibration review; instrument becomes serviceable only after approved passing calibration.
- Test orders can optionally reference an instrument only when it is serviceable, assigned to the same site and in calibration date.

See [Milestone 5 documentation](docs/milestone-5-instrument-registry-calibration.md).

## Milestone 6 — QC control material, runs & review

- Site/method-linked QC control lots with target mean, standard deviation, unit and expiry.
- Immutable QC runs calculate deterministic z-score flags: in-control (≤2SD), warning (>2SD to 3SD), out-of-control (>3SD).
- Out-of-control runs quarantine the instrument; release requires current approved calibration and independently accepted subsequent in-control/warning QC.
- Append-only quality events and operational summary for calibration due dates, control lot expiry, instrument status and QC run decisions.
- React workspace for instrument registration, calibration, QC lots, runs and independent reviews.

See [Milestone 6 documentation](docs/milestone-6-quality-control-runs.md).

**Scope boundary:** No instrument telemetry, automated calibration notifications, certificate verification, complete Westgard multirule QC, patient result auto-release, clinical/GxP validation or accreditation certification. Control/calibration references are metadata only.

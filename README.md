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

## Milestone 5 — Laboratory equipment registry

- Tenant-scoped equipment asset records linked to active lab sites.
- Organization-unique asset codes, category, manufacturer/model/serial, criticality, warranty and calibration due metadata.
- Search, pagination, lifecycle filtering and equipment due-date filtering.
- Role-gated registration and read access.

See [Milestone 5 implementation notes](docs/milestone-5-equipment-registry.md).

## Milestone 6 — Calibration, maintenance & equipment lifecycle

- Append-only calibration, preventive/corrective maintenance, qualification and retirement events.
- Failed calibration/maintenance/qualification places equipment out of service; passed calibration requires a next due date.
- Maintenance start/completion and terminal retirement transitions.
- Atomic event sequence allocation, tenant-scoped history and role-gated event recording.
- React equipment register and service history workspace.

See [Milestone 6 implementation notes](docs/milestone-6-equipment-calibration-maintenance.md).

These are user-entered equipment and service records, not instrument telemetry or verified calibration certificates. No document upload, calibration calculations, automated reminders, vendor integrations or regulatory validation is provided.

## Milestone 7 — QC control material & statistical runs

- Site-scoped QC control lots are linked to published numeric method versions and store target mean, standard deviation, unit and expiry.
- QC runs link a control lot, method and existing lab equipment asset; equipment must be current on calibration.
- Deterministic single-result flags: |z| ≤ 2 in-control, >2 to 3 warning, and >3 out-of-control.
- Out-of-control runs place equipment out of service on a dedicated quality hold.
- Test-order creation rejects equipment that is out of calibration or on QC hold.

See [Milestone 7 documentation](docs/milestone-7-qc-control-material-and-runs.md).

## Milestone 8 — Independent QC review & quality holds

- Every QC run receives an independent accepted/rejected review; the operator cannot review their own run.
- Accepting an out-of-control result does not release the hold.
- Requalification requires a current passed calibration and a subsequent in-control/warning QC run accepted by an independent reviewer.
- Only that accepted subsequent run clears the QC hold and restores equipment to active status.
- Append-only quality event history and 30-day QC/calibration/expiry summary reporting.
- React workspace for QC control lots, run entry, independent review and hold visibility.

See [Milestone 8 documentation](docs/milestone-8-independent-qc-review-and-quality-holds.md).

**Scope boundary:** The ±2SD/±3SD logic is a simple single-result control flag, not a full Westgard multirule QC program. No clinical/GxP validation, accreditation certification, regulatory release decision or instrument telemetry is claimed.


## Milestone 9 — Laboratory materials & lot receiving

- Organization-scoped catalogue for reagents, consumables, reference materials, culture media and other supplies.
- Organization-unique material codes, units, categories and reorder thresholds.
- Site-scoped lot receipt with supplier, receipt date, optional expiry and initial immutable receipt movement.
- Tenant-derived access and role-gated catalogue and receiving APIs.

See [Milestone 9 documentation](docs/milestone-9-laboratory-materials-and-lot-receiving.md).

## Milestone 10 — Inventory ledger, expiry & reorder intelligence

- Append-only, sequenced issue, adjustment and discard movements with actor, note, reference and resulting balance.
- Conditional stock updates prevent negative balances and expired/quarantined lot issue.
- Lot-level movement history, 30-day expiry watch, expired stock visibility and reorder threshold alerts.
- Separate inventory read, catalogue, receipt and movement permissions.

See [Milestone 10 documentation](docs/milestone-10-inventory-ledger-expiry-and-reorder-intelligence.md).

**Inventory boundary:** Stock is operator-maintained; no purchasing/ERP integration, physical stock verification, supplier certification or regulatory release is claimed.


## Milestone 11 — Stock replenishment requisition governance
- Submit organization- and site-scoped requests for active laboratory materials with priority, justification and validated quantities.
- Designated inventory approvers review with reasons; requesters cannot approve their own requests.
- Reviewer attribution and append-only lifecycle events preserve accountability.
- Approval is an internal authorization only: it does not create purchase orders, reserve stock, record receipts or initiate payments.

See `docs/milestone-11-stock-replenishment-governance.md`.

---

## Milestone 12 — Requisition approval portfolio oversight

**Implemented on `main`** and documented in [`docs/milestone-12-portfolio-oversight.md`](docs/milestone-12-portfolio-oversight.md).

- **Portfolio endpoint:** `GET /api/v1/organizations/:organizationId/inventory-requisitions/oversight`
- **Oversight:** Reports submitted, approved and rejected requisitions, submitted requests older than seven days and urgent pending requests. Access requires active organization membership and inventory-read permission.
- **Workspace:** The inventory workspace surfaces approval backlog and aging or urgent request indicators beside lot and stock information.
- **Governance boundary:** Approval metrics do not update stock, reserve materials, create purchase orders, receive lots or initiate payments.

The overview is derived from persisted tenant- or matter-scoped workflow records; it is an operational visibility feature, not an autonomous decision engine.

## Product brief and intended users
LabNexus supports clinical, academic, industrial and research laboratories, laboratory managers, accessioning teams, analysts, quality officers, equipment coordinators and inventory controllers. It emphasizes traceability from sample custody and controlled methods through results, equipment quality and materials.

## Enterprise capability map
- Site-scoped sample accessioning and custody records.
- Versioned methods, test orders, result submission and independent review.
- Equipment registry, calibration lifecycle and quality holds.
- QC control materials, runs and separation-of-duties review.
- Materials catalogue, lot receiving, immutable inventory ledger and expiry/reorder visibility.

## Architecture and quality
React/TypeScript/Vite, Express/TypeScript, MongoDB/Mongoose and Zod in a tenant-aware workspace. Use site-scoped authorization and append-only records for sample, QC and inventory events. Run `npm run typecheck`, `npm test` and `npm run build`; inspect CI before release.

## Laboratory quality and data boundaries
QC flags are limited decision-support signals, not a complete validated Westgard program. Do not treat results as clinical diagnosis, GxP validation, accreditation or regulatory release. Protect sensitive records, enforce role separation, retain provenance, and complete qualified laboratory validation and independent security review before real-world use. Inventory is operator-maintained unless integrated and reconciled against a verified source.

## Dashboard showcase — 12 illustrative screens

These panels are **illustrative interface concepts** with fictional records and synthetic metrics. They are not live production screenshots, verified measurements or evidence that every depicted interaction is deployed. Each screen is presented full-width in a single-column sequence.

### 01 · Laboratory operations overview

![LabNexus illustrative dashboard 01: Laboratory operations overview](docs/assets/dashboard/01-laboratory-operations-overview.svg)

Sample queues, equipment readiness and quality actions.

### 02 · Sample accessioning

![LabNexus illustrative dashboard 02: Sample accessioning](docs/assets/dashboard/02-sample-accessioning.svg)

Sample identity, site, custody and accession status.

### 03 · Test order and method control

![LabNexus illustrative dashboard 03: Test order and method control](docs/assets/dashboard/03-test-order-and-method-control.svg)

Controlled method versions, test orders and authorized equipment.

### 04 · Result review workspace

![LabNexus illustrative dashboard 04: Result review workspace](docs/assets/dashboard/04-result-review-workspace.svg)

Result capture, validation and independent reviewer decisions.

### 05 · Equipment calibration register

![LabNexus illustrative dashboard 05: Equipment calibration register](docs/assets/dashboard/05-equipment-calibration-register.svg)

Equipment status, calibration due dates and service history.

### 06 · Quality control dashboard

![LabNexus illustrative dashboard 06: Quality control dashboard](docs/assets/dashboard/06-quality-control-dashboard.svg)

Control lots, statistical runs and warning/out-of-control flags.

### 07 · Independent QC review

![LabNexus illustrative dashboard 07: Independent QC review](docs/assets/dashboard/07-independent-qc-review.svg)

Independent reviewer decisions and documented rationale.

### 08 · Quality hold management

![LabNexus illustrative dashboard 08: Quality hold management](docs/assets/dashboard/08-quality-hold-management.svg)

Equipment hold state, requalification and release conditions.

### 09 · Laboratory materials catalog

![LabNexus illustrative dashboard 09: Laboratory materials catalog](docs/assets/dashboard/09-laboratory-materials-catalog.svg)

Reagents, consumables, suppliers and site-scoped catalogue.

### 10 · Lot inventory and expiry

![LabNexus illustrative dashboard 10: Lot inventory and expiry](docs/assets/dashboard/10-lot-inventory-and-expiry.svg)

Append-only stock movements, lot balances and expiry watch.

### 11 · Reorder intelligence

![LabNexus illustrative dashboard 11: Reorder intelligence](docs/assets/dashboard/11-reorder-intelligence.svg)

Reorder thresholds, low-stock signals and requisition status.

### 12 · M12 requisition approval oversight

![LabNexus illustrative dashboard 12: M12 requisition approval oversight](docs/assets/dashboard/12-requisition-approval-oversight.svg)

Submitted requisitions, urgent approvals and aging requests.


## Milestone 13 — Specimen chain-of-custody exception review

- Append-only specimen custody records linked to each specimen and its recorded collection event.
- Proposed handoffs require an active same-organization recipient and capture sender, recipient, occurrence time, location, seal/container condition, optional temperature and opaque evidence references.
- Only the intended recipient can accept a pending handoff; conditional version checks prevent duplicate/concurrent acceptance.
- Deterministic exception evaluation flags missing collection records or sequence numbers, incomplete/unaccepted handoffs, duplicate references, out-of-order events, implausible temperatures and compromised seals/containers.
- Quality reviewers record reasoned accepted, rejected or investigation-required decisions in append-only decision history.
- Critical open custody exceptions block new test-order processing and result approval.
- See [M13 implementation notes](docs/milestone-13-specimen-chain-of-custody-review-implementation.md).

This is an internal traceability and review workflow. It does not interpret clinical results, determine specimen validity, track external couriers, upload evidence files, or claim laboratory accreditation/GxP/regulatory certification.

## Roadmap and production readiness
The milestone sections above describe the implemented scope. Future candidates include instrument/LIS adapters, validated electronic signatures, secure evidence storage, controlled result export, monitoring/alerting, disaster-recovery drills and independent laboratory quality validation. These are not claimed as complete.

## Illustrative dashboard gallery
The following 12 vertically arranged screens are **illustrative mockups** with fictional samples, tests and inventory. They are not production captures or connected instrument data.

![LabNexus twelve illustrative dashboard screens](docs/assets/dashboard-gallery.svg)

1. **Laboratory operations overview** — Sample queues, equipment readiness and pending quality actions.
2. **Sample accessioning** — Sample identity, site, custody and accession status.
3. **Test order and method control** — Versioned methods, test orders and authorized equipment.
4. **Result review workspace** — Result capture, validation and independent review.
5. **Equipment calibration register** — Equipment state, calibration due dates and service history.
6. **Quality control dashboard** — Control lots, statistical runs and warning/out-of-control flags.
7. **Independent QC review** — Independent reviewer decisions and documented rationale.
8. **Quality hold management** — Equipment hold state and requalification requirements.
9. **Laboratory materials catalog** — Reagents, consumables, suppliers and site-specific catalog.
10. **Lot inventory and expiry** — Append-only movements, lot balances and expiry watch.
11. **Reorder intelligence** — Reorder thresholds and low-stock visibility.
12. **Audit and traceability** — Sample custody, quality events and tenant access history.

# Milestone 3 — Lab Sites, Sample Accessioning & Chain of Custody

## Scope delivered
- Tenant-scoped laboratory sites with organization-unique site codes, address, timezone and active/inactive state.
- Sample accession records bound to an active laboratory site in the authenticated organization.
- Organization-unique accession numbers, sample name/type/source, collection/receipt timestamps, receiving actor, initial condition, status, current location and operational notes.
- Search, status/site filters, pagination and sample detail endpoints.
- Append-only custody events with per-sample sequence, action, source/destination location, previous/new custodian, actor, timestamp and note.
- Supported custody actions: receive, transfer, check-in, aliquot and dispose. Transfers require a destination and active organization custodian; the current custodian must initiate the transfer. Disposed samples reject further events.
- Role permissions separate site administration, sample read, sample management and custody operations.
- Authenticated React workspace for site setup, sample registration, sample search and custody history.

## API
All routes require a bearer access token and active organization membership resolved from the URL's organization ID.

| Method | Route | Permission |
|---|---|---|
| GET / POST | `/api/v1/organizations/:organizationId/lab-sites` | `sites:read` / `sites:manage` |
| GET | `/api/v1/organizations/:organizationId/lab-members` | `samples:read` |
| GET | `/api/v1/organizations/:organizationId/samples` | `samples:read` |
| POST | `/api/v1/organizations/:organizationId/samples` | `samples:manage` |
| GET | `/api/v1/organizations/:organizationId/samples/:sampleId` | `samples:read` |
| GET | `/api/v1/organizations/:organizationId/samples/:sampleId/custody` | `samples:read` |
| POST | `/api/v1/organizations/:organizationId/samples/:sampleId/custody` | `samples:custody` |

## Security and integrity invariants
1. Organization identity is derived from persisted membership; the API does not accept a client-supplied organization ID in record bodies.
2. A sample's site must be active and belong to the same organization.
3. Site codes and sample accession numbers are protected by compound unique indexes scoped to the organization.
4. Custody target custodians must be active users with active membership in the same organization.
5. A transfer is accepted only from the current custodian; transfer records require both destination and target custodian.
6. Custody events are append-only at the Mongoose model layer and have a unique sequence per sample.
7. The API rejects repeated receipt, invalid transfer/check-in/aliquot data and custody events after disposal.

## Verification
- Unit tests cover custody action policy, tenant-scoped unique indexes, required sample ownership references and ordered custody events.
- CI validates API/web TypeScript, tests and production builds.
- Before production use, add database-backed integration tests for tenant boundary and concurrent custody updates, independent security review, retention policy and validated electronic record controls.

## Explicit limitations
This is not a validated LIMS. No real patient/clinical specimens, diagnostic results, controlled method execution, result approval, e-signatures, GxP/21 CFR Part 11 compliance, temperature sensor integration, secure instrument ingestion, retention certification or regulated audit guarantee is provided. Keep all data fictional until those capabilities receive separate implementation and validation.

# Milestone 3 — Laboratory Sites, Equipment & Sample Accessioning

## Outcome
Introduce organization-owned laboratory sites, equipment registers and sample accessioning with site-level access grants. Organization membership is necessary but does not automatically expose site records. Samples receive a receipt custody event on accession and maintain append-only custody history.

## Laboratory sites
- Site code unique within an organization, name, type, active/inactive status, timezone and structured address.
- Supported site types: clinical, research, academic, industrial, environmental and other.
- Site creation grants the creator an initial site-level permission set.
- Site lists are filtered through the caller's active `site:read` grant.
- Site managers can assign or revoke grants for existing active members of the same organization.

## Site-level permissions
Permissions are independent of organization roles:
- `site:read`, `site:manage`
- `equipment:read`, `equipment:manage`
- `samples:read`, `samples:manage`
- `samples:custody:read`, `samples:custody:record`

The API requires both an organization-level capability and a site-specific grant for write operations. Grant validation enforces read dependencies for management and custody-record permissions.

## Equipment register
- Site-scoped equipment code, name, category, manufacturer/model/serial, operational status and calibration dates.
- Equipment codes are unique within a site.
- Calibration due date cannot precede last calibration.
- Status values: operational, maintenance, out of service and retired.
- This milestone records equipment metadata only; no instrument connectivity or calibration certificate storage is provided.

## Sample accessioning
- Organization-unique accession number, site, sample type, source, optional external reference, collection/receipt timestamps, receiving condition, priority, container, quantity, unit, storage requirement and notes.
- Source values: clinical, environmental, research, industrial and quality control.
- Receiving condition: acceptable, compromised or rejected. Rejected samples enter the rejected state at creation.
- Lifecycle: received → registered / on hold / rejected; registered → on hold / archived; on hold → registered / rejected; rejected → archived.
- Invalid transitions return conflict responses.
- Sample collection time cannot occur after receipt time.
- No patient name, date of birth, medical record number or reportable result field is introduced.

## Chain of custody
- Receipt creates an initial custody event.
- Events record organization, site, sample, event type, actor, timestamp, optional from/to location, temperature, condition and notes.
- Status transitions append corresponding condition/exception/disposal events.
- Custody events are append-only; update and delete query operations are blocked.
- Event history is available only with a site-specific custody-read grant.

## API
All endpoints require bearer authentication and active organization membership. Organization-scoped routes are under `/api/v1/organizations/:organizationId`.

| Method | Route suffix | Purpose |
|---|---|---|
| GET/POST | `/sites` | List granted sites / create site |
| GET/PATCH | `/sites/:siteId` | Read/update site |
| POST/PATCH | `/sites/:siteId/access`, `.../access/:userId/revoke` | Grant/revoke site permissions |
| GET/POST | `/sites/:siteId/equipment` | List/register equipment |
| GET/POST | `/sites/:siteId/samples` | List/accession samples |
| PATCH | `/sites/:siteId/samples/:sampleId/status` | Validated sample lifecycle transition |
| GET/POST | `/sites/:siteId/samples/:sampleId/custody` | Read/append custody history |

## Frontend
The authenticated organization workspace provides site selection, site creation, equipment registration, sample accessioning, sample status transitions, custody-history viewing and site-grant assignment. Static overview figures remain clearly illustrative and are not linked to live sample records.

## Verification
MongoDB-backed integration tests cover site creation, equipment registration, sample accessioning, initial custody event, organization-member isolation, explicit site grant and grant revocation. CI runs typecheck, tests and production build.

## Remaining limitations
- No controlled test method catalogue/versioning, test request/order workflow, result entry, independent result approval or report generation.
- No instrument integration, barcode printer/scanner integration, environmental sensor ingestion, automated quality-control decisions or calibration certificates.
- No patient-identifying or clinical diagnostic data processing should be performed.
- Immutable audit history beyond sample custody, retention controls, validated electronic records, GxP/CLIA/ISO accreditation and regulatory certification are not implemented.

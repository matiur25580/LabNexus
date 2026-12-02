# Milestone 5 — Instrument Registry & Calibration Governance

## Delivered
- Tenant-scoped instrument registry linked to an active laboratory site with unique organization asset tags and serial numbers.
- Instrument metadata includes type, manufacturer/model, location and calibration interval.
- Newly registered instruments start in awaiting_calibration state and cannot be assigned to test orders.
- Calibration submissions record result, performed date, next due date, reference standard, optional certificate reference, notes and performer.
- Independent calibration review is required; the performer cannot review their own calibration.
- Only an approved passing calibration with a future due date can make an instrument serviceable. Failed/rejected calibration leaves the instrument out of service.
- Test orders may optionally reference a serviceable instrument from the same site with a current calibration due date.
- Calibration records and reviews are immutable/append-only.

## API
- GET/POST /api/v1/organizations/:organizationId/instruments
- GET /api/v1/organizations/:organizationId/instruments/:instrumentId/calibrations
- POST /api/v1/organizations/:organizationId/instruments/:instrumentId/calibrations
- POST /api/v1/organizations/:organizationId/instruments/:instrumentId/calibrations/:calibrationId/review
- Test order creation accepts optional instrumentId and validates its site, serviceability and calibration due date.

## Permissions
- equipment:read — all lab roles.
- equipment:manage and equipment:calibrate — owner, lab administrator and lab manager.
- equipment:calibration:review — owner, lab administrator and quality reviewer.

## Boundaries
No instrument connectivity, calibration certificate verification, metrology service integration, automated calibration scheduling/notifications, maintenance work orders, instrument data capture or accreditation claim. Certificate and standard references are declared metadata only.
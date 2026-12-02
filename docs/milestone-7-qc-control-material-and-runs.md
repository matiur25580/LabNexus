# Milestone 7 — QC Control Material & Statistical Runs

## Delivered
- Organization/site-scoped QC control lots linked to a published numeric test method version.
- Control lots record material name, lot number, target mean, standard deviation, unit and expiry date.
- QC runs link a control lot, method version and existing lab equipment asset. Site, method, unit, calibration due date and lot expiry are validated.
- Deterministic single-result control flags: absolute z-score ≤2 is in_control, >2 and ≤3 is warning, and >3 is out_of_control.
- QC observations are immutable and retain observed value, z-score, decision, operator and timestamp.
- Out-of-control QC moves equipment to out_of_service and sets a dedicated qualityHold flag; the hold is preserved across calibration/maintenance events.
- Test orders can only assign equipment that is active, not on QC hold, at the same site and within calibration date.

## API
- GET/POST /api/v1/organizations/:organizationId/qc-control-lots
- GET/POST /api/v1/organizations/:organizationId/qc-runs

## Permissions
- quality:read — all lab roles.
- quality:manage — owner, lab administrator, principal investigator and lab manager.
- quality:run — owner, lab administrator, principal investigator, lab manager and technician.

## Boundaries
No full Westgard multirule algorithm, control material verification, automated QC alerts, instrument telemetry, patient result auto-release, clinical validation, GxP validation or accreditation certification. Target mean and standard deviation are declared metadata.
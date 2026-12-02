# Milestone 6 — QC Control Material, Runs & Review

## Delivered
- Tenant/site-scoped QC control material lots linked to a published numeric test method version, with target mean, standard deviation, unit and expiry.
- QC run observations link a control lot, method version and instrument; instrument calibration must be current.
- Deterministic single-result control flags: |z| ≤ 2 is in_control, 2 < |z| ≤ 3 is warning, and |z| > 3 is out_of_control.
- Out-of-control QC automatically quarantines the instrument. The instrument remains quarantined until a current approved calibration exists and an independent reviewer accepts a subsequent in-control/warning QC run.
- QC observations, calibration reviews, QC reviews and lab quality events are immutable/append-only.
- Quality summary reports instrument status counts, calibration due within 30 days, QC control lot expiry within 30 days and QC decision counts for the previous 30 days.
- React workspace supports instrument registration, calibration submission/review, QC lot registration, QC runs and independent review.

## API
- GET/POST /api/v1/organizations/:organizationId/qc-control-lots
- GET/POST /api/v1/organizations/:organizationId/qc-runs
- POST /api/v1/organizations/:organizationId/qc-runs/:qcRunId/review
- GET /api/v1/organizations/:organizationId/quality/summary
- GET /api/v1/organizations/:organizationId/quality/events

## Permissions
- quality:read — all lab roles.
- quality:manage — owner, lab administrator, principal investigator and lab manager.
- quality:run — owner, lab administrator, principal investigator, lab manager and technician.
- quality:review — owner, lab administrator and quality reviewer.

## Boundaries
This is a basic single-result ±2SD/±3SD control flag, not a full Westgard multirule implementation, statistical validation, clinical diagnostic decision, GxP validation, accreditation or regulatory certification. Control materials and calibration references are not independently verified. No patient-result auto-release is triggered by QC outcomes.
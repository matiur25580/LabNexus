# Milestone 8 — Independent QC Review, Equipment Hold & Quality Reporting

## Delivered
- QC runs require an independent review decision; the run operator cannot review their own observation.
- Accepted/rejected review decisions are append-only and retain reviewer, timestamp and required notes.
- An out-of-control run places the linked equipment out of service on a dedicated quality hold and appends an equipment qualification failure event.
- An out-of-control run remains held even if its review is accepted. Requalification requires a current passed calibration event and a subsequent in-control/warning QC run accepted by an independent reviewer.
- Only that accepted subsequent run can clear qualityHold and restore equipment to active status. Failed/rejected calibration or QC does not release the hold.
- Quality event history is append-only and reports instrument status counts, quality holds, QC decision counts over 30 days, upcoming control-lot expiry and calibration due dates.
- The test-order workflow validates that selected equipment is active, calibrated, same-site and not on QC hold.
- React workspace supports control lot registration, QC runs, independent review, equipment hold visibility and event history.

## API
- POST /api/v1/organizations/:organizationId/qc-runs/:qcRunId/review
- GET /api/v1/organizations/:organizationId/quality/summary
- GET /api/v1/organizations/:organizationId/quality/events

## Permissions
- quality:review — owner, lab administrator and quality reviewer.

## Boundaries
The ±2SD/±3SD flags are simple single-result thresholds, not a complete statistical QC program. No clinical/GxP validation, accreditation certification, regulatory release decision or legal compliance claim is made. Equipment calibration events and QC control values are not independently verified.
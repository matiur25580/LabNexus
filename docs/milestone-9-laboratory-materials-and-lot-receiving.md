# Milestone 9 — Laboratory materials & lot receiving

## Delivered
- Organization-scoped material catalogue for reagents, consumables, reference materials, culture media and other lab supplies.
- Organization-unique material codes, controlled units, category, reorder thresholds and active/archive lifecycle.
- Site-scoped lot receipt with supplier, receipt date, optional expiry, quantity and evidence note metadata.
- Organization/material/lot uniqueness, active-site validation and unit inheritance from the catalogue.
- Initial receipt is recorded as the first immutable stock movement.
- Role-gated catalogue and receipt APIs; tenant identity is derived from authenticated membership.

## Boundaries
No purchasing, supplier onboarding, chemical hazard/SDS validation, cold-chain telemetry, document upload, lot certificate verification or regulated inventory release. Quantities are operator-entered and not independently verified.

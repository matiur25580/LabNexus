# M13 — Specimen Chain-of-Custody Exception Review

## Outcome
Make specimen custody gaps and handoff discrepancies visible, reviewable, and auditable across laboratory workflows.

## Acceptance criteria
- Record tenant-scoped custody transfers linked to a specimen, collection event, and authorized sender/recipient.
- Capture transfer time, location, seal/container condition, temperature metadata when available, and secure evidence-reference metadata.
- Detect missing, out-of-order, duplicate, or implausible custody events deterministically without rewriting source observations.
- Open exception cases for gaps/discrepancies and require authorized quality review with accepted, rejected, or investigation-required outcomes.
- Block internal specimen processing/release states where configured critical custody exceptions remain unresolved.
- Preserve append-only custody events and exception decisions; guard concurrent handoff acceptance.
- Add bounded APIs, specimen custody timeline, exception queue, and tests for ordering, duplicate prevention, RBAC, and tenant isolation.

## Boundaries
No clinical interpretation, laboratory accreditation claim, external courier tracking, patient-identifying data, or automatic specimen validity decision.
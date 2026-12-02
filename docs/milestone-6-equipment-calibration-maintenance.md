# Milestone 6 — Calibration, Maintenance & Equipment Lifecycle

## Outcome
Adds append-only equipment service events and controlled lifecycle transitions.

## Event types and behavior
- Calibration, preventive maintenance, corrective maintenance and qualification record an outcome and performed-at timestamp.
- Maintenance start moves active/out-of-service equipment into maintenance; maintenance completion requires maintenance state.
- Failed calibration, maintenance or qualification moves equipment to out_of_service. A failed calibration clears the next-due date.
- Passed calibration requires a next due date and records last calibration.
- Passed maintenance/qualification can return equipment to active.
- Retirement is terminal; retired equipment cannot receive further service events.
- Event sequence allocation uses a conditional atomic increment and unique equipment/sequence index to reject concurrent stale updates.
- Every event captures actor, notes, optional next due date and a safe evidence reference (document ID / external reference only; no upload).
- Event records reject update/delete operations.

## API
- GET /api/v1/organizations/:organizationId/equipment/:equipmentId/events
- POST /api/v1/organizations/:organizationId/equipment/:equipmentId/events

## Authorization
Only owner, lab administrator, principal investigator, lab manager and quality reviewer may append service events. Tenant scoping is enforced on both equipment and event queries.

## Limitations
No calibration standard calculations, instrument connection, certificate validation, e-signature, reminder delivery, vendor service integration, regulatory validation or audit certification. The system stores user-entered service records and references; it does not independently verify the work or certificate.

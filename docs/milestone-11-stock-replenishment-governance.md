# Milestone 11 — Stock replenishment requisition governance

## Delivered workflow
- Submit a tenant-scoped request for one or more active materials at an active laboratory site.
- Capture priority and a substantive justification; quantities and line count are validated.
- Designated inventory approvers can approve or reject a submitted request with a reason.
- Requesters cannot decide their own submissions.
- Organization-scoped request codes, pagination/filtering, reviewer attribution and append-only lifecycle events.

## API
- `GET /api/v1/organizations/:organizationId/inventory-requisitions`
- `POST /api/v1/organizations/:organizationId/inventory-requisitions`
- `PATCH /api/v1/organizations/:organizationId/inventory-requisitions/:requisitionId/decision`

## Controls and boundaries
Organization identity is derived from active membership, not trusted from request payloads. Every site and material reference is validated against that organization. Approval does not change on-hand stock, create a supplier purchase order, reserve inventory, record a receipt, verify a supplier or initiate payment. Approved requests remain an internal replenishment authorization record and must be fulfilled through separately controlled purchasing and lot-receipt workflows.

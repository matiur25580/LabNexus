# M12 — Requisition approval portfolio oversight

## Purpose
Help laboratory managers monitor replenishment requests awaiting independent approval and identify aging or urgent submissions.

## API
- `GET /api/v1/organizations/:organizationId/inventory-requisitions/oversight`
- Requires active organization membership and `inventory:read`.
- Reports submitted, approved and rejected requisitions, submitted requests older than seven days and urgent pending requests.

## Workspace
The inventory workspace surfaces approval backlog and aging/urgent request indicators beside lot and stock information.

## Boundaries
Approval metrics do not update stock, reserve materials, create purchase orders, receive lots or initiate payments.

# Milestone 10 — Inventory ledger, expiry & reorder intelligence

## Delivered
- Append-only, sequenced stock movement history for issue, inbound/outbound adjustment and discard.
- Conditional quantity updates prevent issuing more than the available lot balance and reject expired/quarantined stock.
- Movement records capture actor, reason, optional reference, timestamp and resulting balance.
- Tenant/site/material/lot-scoped history, available stock summaries, 30-day expiry watch, expired-stock visibility and reorder threshold alerts.
- Separate read, catalogue-management, receipt and stock-movement permissions.

## Boundaries
This is an operator-maintained inventory ledger, not a purchasing/ERP integration or physical stock verification. No automatic reorder, supplier payment, hazardous-material safety certification, expiry extension, or regulatory release decision is performed. A stock movement records an operator action; it does not prove a physical transfer occurred.

# Milestone 5 — Laboratory Equipment Registry

## Outcome
Adds a tenant-scoped asset register for laboratory equipment associated with active laboratory sites.

## Equipment record
- Organization-unique asset code and site association.
- Name, category, manufacturer, model and serial number.
- Criticality (low/medium/high/critical), lifecycle status and installation/warranty metadata.
- Optional next calibration due date and operational notes.
- Tenant/site/status and calibration-due supporting indexes.
- Registration validates the site belongs to the authenticated organization and is active. Organization identity comes from persisted membership, never the request body.

## API
All routes require bearer authentication and active organization membership:
- GET /api/v1/organizations/:organizationId/equipment?page=1&limit=20&search=...&status=...&siteId=...&dueOnly=true
- POST /api/v1/organizations/:organizationId/equipment

## Roles
Equipment read is available to laboratory operational roles and auditors. Registration is limited to owners, lab administrators, principal investigators and lab managers. Technicians do not receive asset-registration permission.

## Limitations
No procurement, depreciation, inventory stock, RFID/barcode scanning, instrument telemetry, vendor integration, document upload or automated calibration scheduling is included. Equipment registration is not proof of qualification or fitness for use.

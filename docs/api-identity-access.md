# LabNexus identity and organization API

All endpoints are versioned under `/api/v1`. JSON errors use `{ "error": { "code": "...", "message": "..." } }`.

## Authentication
- `POST /auth/register` — create an individual account. Requires name, email and a password of at least 12 characters.
- `POST /auth/login` — authenticate with email and password.
- `POST /auth/refresh` — rotate the HttpOnly refresh cookie. Browser requests must include the trusted Origin.
- `POST /auth/logout` — revoke the current refresh session.
- `POST /auth/logout-all` — revoke all refresh sessions for the authenticated account.
- `GET /auth/me` — return the safe profile and active organization memberships.

Access tokens are short-lived HS256 JWTs sent in the Authorization bearer header and kept in frontend memory. Refresh tokens are opaque random values stored only as SHA-256 digests in MongoDB and delivered in an HttpOnly cookie.

## Organizations
- `POST /organizations` — create an organization and owner membership; body: `{ "name": "...", "slug": "..." }`.
- `GET /organizations` — list the authenticated user's active organization memberships.
- `GET /organizations/:organizationId` — read an organization when the caller has active membership.
- `GET /organizations/:organizationId/members` — list members for roles with `members:read`.
- `POST /organizations/:organizationId/members` — add an already registered active account by email; body: `{ "email": "...", "role": "technician" }`.
- `PATCH /organizations/:organizationId/members/:membershipId/suspend` — suspend a member subject to role and last-owner safeguards.

Organization identity and role are always resolved from the verified bearer identity and persisted membership. Client-supplied user IDs, organization roles and permission claims are never trusted.

## Role baseline
Roles: owner, lab_administrator, principal_investigator, lab_manager, technician, quality_reviewer, auditor, read_only_analyst. Owner and lab administrator can manage ordinary memberships; only owner can grant owner/lab-administrator roles or suspend another owner/administrator. The final active owner cannot be suspended.

## Limitations
Member addition requires an existing active account; invitation email delivery is not implemented. Owner transfer, SSO, MFA, lab/site-level scopes, specimen/sample records, controlled methods, chain of custody, result entry/approval, immutable audit history, retention controls, instrument integrations and regulatory validation remain out of scope. Do not use this milestone with real specimen, patient or reportable result data.

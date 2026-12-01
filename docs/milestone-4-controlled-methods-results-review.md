# Milestone 4 — Controlled Methods, Test Orders & Independent Result Review

## Outcome
Add versioned laboratory method definitions, test orders tied to published method versions, immutable result submissions and an independent review decision. A result submitter cannot approve or reject their own result. Workflow events, method releases and result reviews are append-only.

## Controlled method versions
- Organization-unique method code with sequential immutable versions.
- Method metadata includes name, analyte, supported sample types, result type, unit, optional numeric reference range, qualitative options and procedure summary.
- Result types: numeric, text and qualitative.
- Numeric methods require a unit; qualitative methods require an explicit allowed-value list.
- A method version is a draft when created. Publication is a separate release record and requires a different authorized reviewer than the creator.
- A newer draft does not disable the currently published version. Once a newer version is published, only that latest published version is available for new orders; older versions remain linked to historical orders.

## Test orders
- Test orders link an organization, active lab site, registered sample and published method version.
- The sample type must be supported by the method version.
- The sample moves to `in_processing` when the first test order is created.
- Lifecycle: requested → in progress → completed; requested/in-progress orders may be cancelled with a reason.
- Completion is not directly user-editable: an order becomes completed only after a result is approved.
- Assigned users must be active members of the organization.

## Immutable result submissions
- Result submissions are versioned per test order and capture method version, sample, value, unit, out-of-range flag, submitter, timestamp and notes.
- Numeric results must use the method's declared unit; range checks are calculated server-side and surfaced as an out-of-range flag.
- Text results require text; qualitative results must match the method's allowed values.
- A submitted result is immutable. A new version may be entered only after the prior version is rejected.
- An approved result cannot be overwritten or silently amended. Post-approval correction/amendment workflows are not included.

## Independent review (maker-checker)
- Review decisions are approved or rejected and are stored as immutable review records.
- The reviewer must have the `results:approve` organization permission and must be a different user from the result submitter.
- Rejection requires a meaningful note. Approving an out-of-range numeric result also requires a rationale note.
- A rejected result leaves the order in progress so a new result version can be submitted.
- An approved result completes the order. When all sample orders are completed or cancelled and at least one is completed, the sample is marked completed.

## Append-only workflow audit
Events record method version creation/publication, test-order creation/start/cancellation, result submission and result approval/rejection. Events include organization, actor, timestamp and relevant site/sample/order references. Test method versions, result versions, review records and workflow events reject update/delete operations.

## API
All routes require bearer authentication and active organization membership under `/api/v1/organizations/:organizationId`.

| Method | Route suffix | Purpose |
|---|---|---|
| GET/POST | `/test-methods` | List/create method versions |
| POST | `/test-methods/:methodId/publish` | Independently publish a method version |
| GET/POST | `/test-orders` | List/create test orders |
| PATCH | `/test-orders/:orderId/status` | Start/cancel an order |
| GET/POST | `/test-orders/:orderId/results` | Read/submit immutable result versions |
| POST | `/test-results/:resultId/review` | Approve/reject a result |
| GET | `/test-orders/:orderId/events` | Read append-only workflow events |

## Verification
MongoDB integration tests cover method publication maker-checker, order creation and execution, result entry, submitter self-review rejection, technician review permission denial, independent approval, order completion, sample completion and workflow event recording. CI runs typecheck, tests and production build.

## Explicit limitations
- No instrument/LIS/ELN integration, barcode scanner/printer, automated QC rules, calibration certificate workflow or report/PDF generation.
- No multi-analyte structured panel, reference interval demographic stratification, uncertainty calculation or automatic clinical interpretation.
- No post-approval amendment, legal hold, retention automation, validated electronic signature or regulated audit certification.
- Use fictional data only. No patient identifiers, clinical diagnosis, reportable result or validated GxP/CLIA/ISO workflow is supported.

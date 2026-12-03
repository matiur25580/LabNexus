# M13 implementation — Specimen chain-of-custody exception review

## Delivered workflow
- Append-only, tenant-scoped specimen custody records linked to the sample and its collection record.
- Proposed handoffs capture sender, active organization recipient, time, location, seal/container condition, optional temperature and opaque evidence references.
- Recipient-only handoff acceptance uses a conditional pending-state/version update; duplicate handoff references and concurrent sequence collisions are rejected.
- Deterministic exception evaluation detects missing collection records or sequence numbers, incomplete or unaccepted handoffs, duplicate references, out-of-order occurrence times, implausible temperatures and compromised seals/containers.
- Quality reviewers record reasoned accepted, rejected or investigation-required decisions. Decision records are append-only and revision-scoped.
- Critical open custody exceptions block new test-order creation and result approval.
- Bounded tenant-scoped exception registers and a React custody workspace expose the timeline and review queue.

## Security and integrity
- Organization scope comes from authenticated membership middleware; client organization identifiers are checked against that membership.
- Samples, collection records, handoffs and exceptions are resolved within the active tenant.
- Handoff recipients must be active members of the same organization; only the proposed recipient may accept.
- Evidence is opaque reference metadata only. No binary upload, retrieval or external courier connector is included.
- Source custody observations are never rewritten by exception evaluation.

## Validation and boundaries
- Unit coverage verifies deterministic exception classification, ordering, duplicate references, missing collection, temperature plausibility and pending handoffs.
- API integration coverage should verify tenant isolation, RBAC, recipient-only acceptance, duplicate prevention, stale acceptance and critical-exception processing gates.
- This is an internal traceability and review workflow, not clinical interpretation, specimen-validity automation, laboratory accreditation, courier tracking or regulatory certification.

# CLT-DATA-003 — Identity and Authorization

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-019; CLT-012 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the identity and authorization requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Supabase Auth user ID references clt.profiles; active status is separate from user identity. Staff assignment is live DB state rather than metadata. require_permission checks AAL2, a live auth.sessions record and permission mapping. Role assignment forbids self-assignment. Warehouse operations require warehouse_access as a second boundary.

## Requirements, risks and remediation

Registration/profile provisioning uses ensure_profile; all customer commands use actor(). Membership scopes read data; B2B transaction activation deferred. Operator and reviewer separate for receipts, procurement approval and refunds. Revoke sessions and disable profile/role through a separately approved operational procedure; do not accept a browser-provided user ID. Local tests inject synthetic claims; not evidence of working Auth OTP/MFA or session revocation through HTTP.

## Acceptance criteria

Test anonymous denial, cross-customer and org isolation, AAL1 refusal and role escalation. Before real user enrollment verify JWT server-side, staff MFA, revocation, rate controls and audited administrative bootstrap.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

# CLT-DATA-015 — Business Account Infrastructure

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-005/011/017 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the business account infrastructure requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

organizations and memberships define active buyer/member/owner/approver roles. Scope helper requires active membership and organization. business_quotes and items model B2B RFQs; read RLS prevents cross-organization access. Retail checkout rejects organization input rather than pretending enterprise terms exist.

## Requirements, risks and remediation

No credit, deferred payment, organization purchase approval, wholesale pricing or live B2B contracting. Establish verified organization enrollment and buyer/approver authority; customers must not self-assign membership. Admin write commands and organization-specific addresses/pricing deferred.

## Acceptance criteria

Test organization A/B read isolation. Require business policy, membership revocation, approval chain and independent financial review prior to B2B activation.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

# CLT-DATA-017 — Audit and Governance

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-020/022/023 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the audit and governance requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Append-only audit_events include actor type/ID, action, target, correlation, timestamp, reason and limited state detail. Role changes, publication, compatibility review, pricing, procurement, receipts, checkout, cancel/expire, payments, refunds and shipping/returns record audit events atomically. Auditor read requires active permission and MFA.

## Requirements, risks and remediation

Owner-operated maintenance outside command path requires separately logged authorization. Outbox has dedupe keys and status; dispatch worker, signed audit export, tamper-evident offsite retention and incident alerting not implemented. No secrets or full event payload in audit. Do not expose sensitive customer detail to all staff.

## Acceptance criteria

Test immutable audit/movements and authorized reads; require independent review exact commit and retention policy.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

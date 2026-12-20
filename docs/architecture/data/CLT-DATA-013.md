# CLT-DATA-013 — Returns and Refunds

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-010/014/015 |
| Implementation | [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the returns and refunds requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Customer requests return only against owned fulfilled order item; total return quantity cannot exceed dispatched quantity under order lock. Warehouse receives into quarantine; separate inspector restocks or records damage. Finance requests positive refund bounded by captured amount minus all reserved refund requests, distinct approver approves, integration completes exact amount/currency once.

## Requirements, risks and remediation

Return and refund deliberately separate: no automatic refund or restock. Refund request ceiling is conservative even if provider failure (manual review required); failure, full replacement, trade-in, eligibility/time-window decisions and actual provider refund IDs still need workflows. Store documented reasons, never rely on client prices.

## Acceptance criteria

Test excess return, damaged disposition, excess refund, unauthorized approval and duplicate completion; require legal return/warranty terms and reconciliation before live activation.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

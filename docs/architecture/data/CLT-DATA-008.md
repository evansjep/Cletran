# CLT-DATA-008 — Inventory Ledger

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-013/014 |
| Implementation | [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the inventory ledger requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

stock_movements are append-only with unique command key, source, reason and signed quantity deltas. stock_balances is transactionally maintained under row lock; on_hand >= reserved+quarantined+damaged, each nonnegative. Available is derived. Receiving, QA, reserve/release, shipment and return commands create exact ledger entries; retries bind payload.

## Requirements, risks and remediation

Checkout locks candidate variant rows and then stock rows in variant order. Commit stock and order atomically; rollback on constraint failure. Reservations expire after 15 minutes, explicit service command releases bounded due orders; scheduler not yet configured. No client stock updates. Transfers, in-transit, physical counts and governed write-offs remain future commands.

## Operational command addendum

stock_reconciliation compares every cached balance with summed movement deltas; it is a private security-invoker view. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Concurrent two-connection test must admit one of two quantities 4 against stock 5, no negative, orphan order or duplicate hold. Reconcile sums to balance and document deadlock retry policy.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

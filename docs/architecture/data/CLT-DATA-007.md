# CLT-DATA-007 — Procurement Infrastructure

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-007/014/015 |
| Implementation | [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the procurement infrastructure requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Supplier qualification and manufacturer evidence precede commitment. Suppliers, quotes, purchase orders/lines, receipts, landed-cost components and invoices use durable relations. PO transition commands enforce distinct approver and qualified supplier. Receipt idempotency checks exact line and quantity; PO lock protects against over-receipt; stock enters quarantine.

## Requirements, risks and remediation

Independent QA disposition unquarantines accepted stock or marks damage. Landed cost records are modeled but allocation/FX/AP posting and PO creation UI remain incomplete; supplier contracts and real invoices remain private. No supplier portal permissions active.

## Operational command addendum

create_purchase_order now creates a validated draft and lines via a scoped staff function. Supplier qualification and financial AP integration remain separate. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Test submit/approve/order/receive/inspect, excess and duplicate receipt. Require verified supplier onboarding, costing and exception controls before procurement starts.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

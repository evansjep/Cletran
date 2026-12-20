# CLT-DATA-012 — Fulfillment Architecture

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-014/010/013 |
| Implementation | [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the fulfillment architecture requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

ship_item checks warehouse-scoped AAL2 staff, paid order, committed reservation and remaining quantity under order and reservation locks. Unique command binds exact item/quantity. It writes shipment, movement and ownership in one transaction, updates partial/full fulfillment, and deducts on-hand and reserved together.

## Requirements, risks and remediation

Synthetic dispatch does not assert real delivery. Shipment status fields exist but carrier adapters, addresses, routing, proof of delivery and pickup redemption are unimplemented. Warranty begins at simulated dispatch; production warranty commencement needs founder/legal confirmation. Fulfillment cancellation after payment requires separate refund/reservation remediation.

## Acceptance criteria

Test partial ship, identical repeat, no duplicate deduction, no unpaid ship. Before live service prove provider SLA, customer address handling, traceable delivery and exception retries.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

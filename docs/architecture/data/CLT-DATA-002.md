# CLT-DATA-002 — Domain Ownership and Schema Boundaries

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-002/011/013 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the domain ownership and schema boundaries requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Identity: profiles, organizations, memberships and staff roles. Catalogue/compatibility: products, variants, specs, evidence, devices. Commercial/procurement: prices, policies, POs, receipts. Inventory: balances and immutable movements. Commerce: carts, orders/reservations. Payments/finance: attempts, events, refunds and postings. Fulfillment/ownership/care: shipments, returns, warranties, cases. Governance: audit/outbox. Intelligence uses transactional facts, not a competing dataset.

## Requirements, risks and remediation

Domain DDL uses explicit keys and scoped commands; no public table edits. Data API exposes only catalogue, own orders/cart/ownership and scoped organizations. Supplier contracts, event payloads, ledgers and role assignment stay private. Views may filter and never redefine authority.

## Acceptance criteria

Check exposed schemas and ACLs; validate each command's dependencies. No independent analytics infrastructure; sanitized aggregate reports are deferred.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

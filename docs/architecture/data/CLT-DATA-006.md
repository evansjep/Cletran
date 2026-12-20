# CLT-DATA-006 — Pricing and Commercial Authority

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-005/008/013 |
| Implementation | [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the pricing and commercial authority requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Currency code and exponent are explicit; prices are bigint minor units bounded per variant. GiST exclusion prevents overlapping retail price intervals per variant/market/channel; historical intervals are immutable. Each order line retains SKU/name, price ID, unit amount, quantity and inclusive tax snapshot. Checkout uses DB time and price, not client input. Synthetic delivery policy is authoritative only for test.

## Requirements, risks and remediation

Inclusive tax rounding uses numeric intermediate and round per line; fixture 750 basis points is illustrative, not a legal tax ruling. Promotions schema not activated; no implied discount. Price changes create new intervals; early price replacement requires governed successor procedure. Real tax, withholding, delivery jurisdiction and promotion engine are activation gates.

## Acceptance criteria

Verify overlapping interval rejection, price and total snapshot consistency; require accountant validation and effective-date changes before production.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

# CLT-DATA-004 — Catalogue Architecture

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-006/015; CLT-013 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the catalogue architecture requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Nine canonical departments; category parent must share department. Manufacturers, brands, families, SKUs, specifications, evidence, media, collections, bundles and warranty policies have relational keys. Product statuses draft → under_review → approved → published → suspended/archived. Unique SKUs, barcodes and effective prices.

## Requirements, risks and remediation

product_transition enforces distinct reviewer and publisher, QA flag, approved media/evidence, typed required specs, active price and compatibility evidence. Only published enabled variants with active retail price and market/channel availability reach api.catalogue. Product onboarding commands/asset scanning and actual supplier authenticity remain unimplemented; seed is synthetic and deliberately bypasses publication for test setup.

## Acceptance criteria

Verify unpublished variants excluded, publish gate rejects incomplete evidence, and no public writes. Complete curation/quality SOP and audited content administration before onboarding real catalogue.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

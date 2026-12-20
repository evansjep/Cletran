# CLT-DATA-005 — Compatibility Intelligence

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-016; CLT-015 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the compatibility intelligence requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Device family/model/generation/region and connector, protocol, watts, dimensions and wireless capabilities are explicit. Accessory capabilities and reviewed evidence are separate. evaluate_compatibility treats hard connector or exact fit mismatch as incompatible, lower watts/protocol mismatch as limitations; missing data or evidence is unverified. Latest evidence revision controls; public_compatibility hides unpublished variants.

## Requirements, risks and remediation

record_compatibility requires reviewer permission, source and revision. A verified assertion requires reviewer/time; inconclusive evidence must not be marketed as certified. Fit uses exact model matching, not tolerance inference. Cable current, USB protocol negotiation, wireless feature nuances and multi-connector products need deeper standards modelling and actual laboratory validation.

## Acceptance criteria

Test four classifications, unauthorized modification, conservative unknowns and contradictory evidence. No AI text is accepted as verification; require manufacturer/test references.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

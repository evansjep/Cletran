# CLT-DATA-023 — Database Acceptance Register

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-020/023; CLT-DATA-001–022 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the database acceptance register requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Baseline Genesis-002 6f548158e4f458897d3469bf7cc35212179d2f79; branch foundation/clt-genesis-004; Genesis-003 d57980f14131a0f94f7258805748b9b929d7897e remains sibling. No merges or hosted changes. Seven local Python simulator tests passed; SQL suite and concurrency are executed by exact-head CI if runner can initialize full stack. This register deliberately does not claim CI passed until job evidence is inspected.

## Requirements, risks and remediation

A repository: verify diff/base/head. B reproducibility: two resets. C identity/D catalogue/E inventory/F commerce/G payment/H fulfillment/I security/J recovery: assess test evidence and gaps per document. K CI: exact head all required jobs. L independent: separate authorized reviewer; M founder: explicit approvals. Unverified is BLOCKED, observed failure FAIL. Author evidence is not independent review. No production or hosted acceptance claimed.

## Operational command addendum

Five ordered migrations; the revised exact-head CI includes simulated settlement, ledger matching, organization/customer isolation and support/rights commands. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Freeze exact SHA, record logs, resolve observed failures, seek independent reviewer and founder approval. Unimplemented capabilities remain blocked at corresponding full-scope gates.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase local development](https://supabase.com/docs/guides/local-development) and [CLI reference](https://supabase.com/docs/reference/cli/introduction) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

Extended suite: [edge cases](../../../supabase/tests/edge_cases.sql) verifies live-session requirement, blocked publication, separate authorized publication, timed-out reservation release, late callback, payload conflict and catalogued function/view privileges. Run twice on reconstructed local stack. SQL claim injection remains restricted to synthetic tests.

# CLT-DATA-021 — Infrastructure Recovery

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-012/019/020 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the infrastructure recovery requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Local reset reconstructs data from versioned migrations/fixtures; DB transactions roll back on inventory constraint failure. Held unpaid reservations expire/release; captured exceptions prevent unexpected shipping. Outbox and immutable events enable future replay/reconciliation. No dedicated Cletran hosted environment discovered.

## Requirements, risks and remediation

When separately authorized, distinguish dev/staging/prod projects, separate keys and isolated test users; verify plan-specific backup retention/PITR and simulate point-in-time restore into disposable environment. Proposed RPO 15 minutes, RTO four hours for commercial scale only if plan and drills substantiate. Incident: freeze writes, capture evidence, safe replay/forward-fix, reconcile stock/finance, restore only with approval.

## Acceptance criteria

Test clean rebuild and rollback; record restore drill, backup coverage and disaster access before production. Do not restore unrelated projects.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase local development](https://supabase.com/docs/guides/local-development) and [CLI reference](https://supabase.com/docs/reference/cli/introduction) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

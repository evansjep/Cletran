# CLT-DATA-020 — Database Performance

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-012/013 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the database performance requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

FKs, unique keys and selective indexes cover product/category, compatibility latest revision, order/user and org history, due orders, PO lines, stock movement, returns, and audit target. Price interval GiST enforces nonoverlap. Transactional lock order fixed for checkout variants; SQL queries operate without client-side stock aggregation.

## Requirements, risks and remediation

No speculative scale claims. Proposed targets: catalogue read p95 <250ms DB time on 10k variants; compatibility p95 <150ms; checkout p95 <500ms excluding providers under controlled concurrency; benchmark with generated synthetic workload and EXPLAIN (ANALYZE, BUFFERS). Current tiny fixtures prove invariants, not these targets. Keyset page orders by created_at/id when implementing API. More indexes need evidence.

## Operational command addendum

performance_smoke.sql executes EXPLAIN ANALYZE BUFFERS against tiny synthetic fixtures in CI; no scale benchmark is implied. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Record engine/version, rows, plans, concurrency and latency; run load/recovery in isolated environment. Production telemetry and query monitoring deferred.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

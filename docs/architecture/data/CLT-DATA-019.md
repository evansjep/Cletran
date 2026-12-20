# CLT-DATA-019 — Migration Governance

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-012/020/022 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the migration governance requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Ordered timestamp SQL files in supabase/migrations, local config and reproducible seed. Files authored manually with standard version names because shared workspace has no CLI; CI pins CLI 3.7.0 release digest and invokes local start/reset/list. Each migration uses transaction boundaries; grants and RLS explicit. No linked project or remote migration.

## Requirements, risks and remediation

After acceptance never edit applied migration; add reviewed forward migration. Reset is local disposable only. No `supabase link`, `db push`, hosted reset or secret output. Separate environments; production seed disabled; enable markets only via authorized operational configuration. Generated database TypeScript deferred to G005 pending actual schema verification.

## Operational command addendum

The fifth ordered migration contains operational commands. In the initial candidate no migration was applied to a hosted instance. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Clean initialization twice, schema inventory and exact Git SHA; failure stops rollout. Before hosted promotion verify project ref, migration history, approved backup and rollback plan.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase local development](https://supabase.com/docs/guides/local-development) and [CLI reference](https://supabase.com/docs/reference/cli/introduction) (accessed 2026-12-20).

- [Supabase CLI v3.7.0](https://github.com/supabase/cli/releases/tag/v3.7.0), verified release 2026-12-17; CI verifies Linux AMD64 archive checksum.

## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

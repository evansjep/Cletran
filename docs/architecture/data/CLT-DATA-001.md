# CLT-DATA-001 — Database Architecture

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-011/013; ADR-006/007 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 02](../../../supabase/migrations/20261220010002_supply_pricing_stock.sql); [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the database architecture requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

PostgreSQL 17 is the single proposed transaction authority. Supabase Auth owns identity, native Storage owns object metadata and PostgreSQL owns commerce state. No separate ledger/database is created. `clt` is private to PostgREST; `api` is explicitly exposed and contains security-invoker read views. A single local project, `cletran-local-only`, is configured in supabase/config.toml. No dedicated hosted Cletran project was visible.

## Requirements, risks and remediation

Keep domain joins in one database and execute mutations through small commands. Markets and channels ship disabled; local fixtures enable NG retail only. No production connection, identity or storage setup is authorized. Database command transport is a remaining application decision.

## Operational command addendum

A fifth forward migration adds scoped operational commands and the settlement record; it is included in clean construction. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Five migrations install from an empty local stack; compare schema/grants and exact versions. Required next: approved environment, verified connection identity, independent review and recovery rehearsal.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase local development](https://supabase.com/docs/guides/local-development) and [CLI reference](https://supabase.com/docs/reference/cli/introduction) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

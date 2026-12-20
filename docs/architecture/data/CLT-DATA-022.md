# CLT-DATA-022 — Integration Contracts

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-011/012/019 |
| Implementation | [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the integration contracts requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Storefront reads api.catalogue and scoped views. Commands use private clt functions; a future server adapter must validate Auth JWT and relay authorized caller context with narrowly constrained database privileges; never treat untrusted JWT claims/session variables or generic service role as customer authority. This stage contains no Next.js app or live HTTP mutation API. External payment adapter receives verified event, binds exact fields to restricted function; offline simulator validates HMAC and schema.

## Requirements, risks and remediation

Use server-only secrets, TLS, provider signature verification, amount/currency/reference check, idempotent command and atomic event effect. Failed/malformed/unknown events need controlled durable ingress and dead-letter/replay before live service. Logistics interface follows immutable shipment IDs; real tracking/code mapping deferred. Generated TS types/typed request contracts in Genesis-005.

## Acceptance criteria

Verify exact runtime transport with signed sessions, privilege isolation, simulated retry and negative tests; do not grant direct arbitrary SQL to clients or expose clt via Data API.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

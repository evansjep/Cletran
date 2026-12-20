# CLT-DATA-014 — Ownership and Warranty

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-010/015/016 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the ownership and warranty requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Warranty policy revisions are immutable; order line references policy and shipment creates an ownership snapshot with quantity, issuer, terms and start/end. User only sees own records. Saved devices and support_cases provide future foundations (technical, complaint, warranty).

## Requirements, risks and remediation

No product serial registration, actual repair case, replacement workflow, document upload or optional protection product activated. Manufacturer/supplier/Cletran issuer categories are distinct. Dispatch start is a simulation; actual start and terms require jurisdictional review. Do not claim insurance or manufacturer authorization.

## Operational command addendum

save_device and open_support_case are now command-implemented with ownership checks. No real warranty promise. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Test own ownership and cross-customer isolation; verify warranty end derived from immutable policy. Extend support command, evidence retention and claim status before customer enrollment.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

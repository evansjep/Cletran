# CLT-DATA-018 — Privacy and Data Protection

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-019/017 |
| Implementation | [migration 01](../../../supabase/migrations/20261220010001_identity_catalogue.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the privacy and data protection requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Nigeria Data Protection Act 2023 identifies lawful basis, transparency and data subject rights (sections 24–27 and Part VI). Nigeria-first remains a proposal. Design stores minimum identity references, no payment card credentials; privacy_requests records access/correction/deletion workflow foundation. User ownership RLS and private storage constrain access.

## Requirements, risks and remediation

Technical recommendations: map purpose/lawful basis, disclose processors/transfers and retention, obtain valid consent where applicable, review cross-border safeguards, establish secure access/correction/deletion exports, delete only non-required data and preserve required financial/audit integrity. Nigeria consumer protection, taxation, product safety/import and warranty obligations require qualified local review. No legal compliance certification; synthetic tax rate not prescribed.

## Operational command addendum

request_privacy now creates an authenticated request record; processing of legal rights remains an operational workflow. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Document data inventory, privacy notice, DPA, retention/rights process, legal approvals and data breach response before real customer data.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) (accessed 2026-12-20).

- [Nigeria Data Protection Act, 2023](https://ndpc.gov.ng/wp-content/uploads/2024/03/Nigeria_Data_Protection_Act_2023.pdf), [FCCPC](https://fccpc.gov.ng/) (reference for qualified review; accessed 2026-12-20).

## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

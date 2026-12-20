# CLT-DATA-011 — Financial Reconciliation

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-008/013; CLT-019 |
| Implementation | [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the financial reconciliation requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

postings records one positive balanced debit-credit pair with unique source key, order and currency. Capture debits processor clearing and credits customer liability; refund reverses that pair. Amounts use bigint; append-only events and postings secure historical evidence. settlement_exceptions records contradictory amount/currency or unexpected capture.

## Requirements, risks and remediation

This is a limited commerce liability subledger, not statutory accounting and not revenue recognition. Batch settlement import, actual fees/taxes, COGS, supplier payable, FX, revenue posting and bank matching are not yet command-implemented. Restrict control adjustments and require reviewed compensations; reconciliation operator must match external records when authorized.

## Operational command addendum

record_simulated_settlement matches one captured order net of completed refunds, gross = fee + net, and creates immutable cash/fee pair postings once. Mismatches become exceptions. Actual batch settlement, COGS and statutory records remain blocked. [Migration 05](../../../supabase/migrations/20261220010005_operational_commands.sql).

## Acceptance criteria

Test one capture posting, one approved refund posting despite retries; review expected vs observed. Accountant must approve chart, posting rules and end-to-end settlement before real money.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

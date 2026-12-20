# CLT-DATA-009 — Commerce Transaction Architecture

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-010/013 |
| Implementation | [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql); [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the commerce transaction architecture requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Authenticated active profile creates cart and writes quantities. Checkout locks owned open cart; checks market/retail/warehouse enabled, configured delivery method, published variant, availability and effective prices. No client amount accepted. Command key bound to buyer/cart/warehouse/method, unique order per cart. Pending order, snapshot lines, hold, simulated attempt and outbox inserted in one transaction.

## Requirements, risks and remediation

Order/payment/fulfillment states independent. Cancel/expire/fail release held stock; paid hold committed, shipment consumes it. Checkout uses pickup or synthetic flat delivery only; address collection/validation, taxes by jurisdiction, promotions, anonymous carts, real payment retries and complete state-machine exception workflow remain future. No order can be shipped from captured_exception.

## Acceptance criteria

Test cross-user denial, retry exactness, invalid input, cancellation, failed payment and rollback. Production transport must verify session and idempotency, return authoritative total, and handle transaction retry.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

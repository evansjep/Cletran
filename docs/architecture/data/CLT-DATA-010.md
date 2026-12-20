# CLT-DATA-010 — Payment Infrastructure

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-005/008/019 |
| Implementation | [migration 03](../../../supabase/migrations/20261220010003_commerce_payments.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the payment infrastructure requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Provider-independent payment attempts store UUID reference, integer amount/currency and state. apply_payment_event accepts only restricted integration service, dedupes exact event ID/payload, locks order before effects, records amount/currency mismatch, prevents stale failures undoing success, and routes late capture to exception without re-reservation. A local Python adapter validates HMAC and exact JSON schema.

## Requirements, risks and remediation

Recommended shortlist for proposed Nigeria launch: Paystack first subject to merchant approval, fees and settlement pilot; Flutterwave and Monnify alternatives; Stripe eligibility must be checked against entity/country. No genuine payment provider initialized. Paystack public Nigeria local quote 1.5% + NGN 100, waiver under NGN 2,500, cap NGN 2,000; Flutterwave advertises 2% local. Terms and taxes may vary; validate actual contract, KYC, fraud, refund and settlement capability. Simulated HMAC is not provider signature implementation.

## Acceptance criteria

Test invalid/mutated signature, duplicate fields/event, mismatched amount, out-of-order and late capture. Live signature verification, reconciliation and event replay worker remain explicit future acceptance.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase database testing](https://supabase.com/docs/guides/local-development/testing/overview) (accessed 2026-12-20).

- [Paystack pricing](https://paystack.com/pricing), [payment channels](https://paystack.com/docs/payments/payment-channels/), [Flutterwave Nigeria pricing](https://flutterwave.com/ng/pricing), [Monnify pricing](https://monnify.com/pricing), [Stripe global availability](https://stripe.com/global) (accessed 2026-12-20).

## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

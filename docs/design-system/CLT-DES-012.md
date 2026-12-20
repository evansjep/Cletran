# CLT-DES-012 — Customer Ownership Experience

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Account is minimum viable ownership portal, eventually the customer's verified purchases and selected devices. Planned profile/auth/security and saved addresses (collect only required data, explicit consent for notifications), order history/tracking with server states, saved products/devices, digital purchase and warranty evidence, return request, support case and status with accountable response. Separate customer and organizational accounts, permissions per CLT-011/013/019. On current preview anonymous memory-only selection, clear on reload, no sign-in or collection of personal details. Account overview, simulated order record, saved products/devices, warranty/returns empty, support empty, preferences/security planned. No claims of digital warranty or payment; sample order only becomes visible on simulation and explicitly not tracked. Delivery estimate and warranty terms shown before real purchase, digital receipt with exact order snapshots and explicit access restrictions. Failed/pending payment must not produce confirmed purchase, retry only using provider state and correct idempotency; UI treats local simulation outcomes visibly distinct. Future support: identify case, preserve customer rights/appeal, show next step and elapsed time; staff should never see card/bank info. Allow deletion/retention where law and finance obligations allow after legal review.

Business quote concept and future approvals delegated to authorized roles; no credit or live service promised.

## Implementation

[Ownership, business and order routes](../../design-preview/README.md) are fixture-driven, not access systems.

## Acceptance

Test saved state, pending/failure vs confirmed, no PII, no unauthorized data; backend proof of authorization, logging, IDOR prevention and account recovery before activation.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

# CLT-DES-005 — Typography System

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Use Manrope as provisional functional and editorial family: 400 body, 700 headings/actions; fallback system sans. The local WOFF faces are covered by the accompanying SIL Open Font License; preserve notice and verify derivation and character coverage before production. Logo lettering is original vector outline, not interface type. System monospace for model, lot, tracking code and numeric identifiers, not general body. Prices and table values use tabular numerals and explicit NGN display. Avoid uppercase sentences and decorative giant headings. Display scale responsive clamp 2.125–3.75 rem, h2 1.5–2.125, h3 1.375, body 1, supplementary .875/.8125; line length 50–70 characters for editorial and body leading 1.55, title 1.12. Tight tracking only at headline, not small type. Hierarchy via semantic h1 then h2/h3, not typography alone. No line clipping when text size increases, use wrap and min-content handling. On mobile prioritise product names and prices over campaign labels. Technical specs use human-readable units, feature-specific values and unambiguous missing-data copy.

Font files locally served, swap fallback; system glyph fallback for ₦ and locale characters. Verify extended Latin and relevant scripts where market expansion approved; if Arabic required, adopt matching licensed Arabic family and RTL layouts separately. No remote font requests or third-party tracking.

## Implementation

[Font license](../../design-preview/assets/Manrope-OFL.md), local WOFF assets, token scale and gallery specimen.

## Acceptance

Test 200% text zoom, 320px layout, ₦ and accents, French copy length, fallback metrics; no permanent wordmark or type approval. Support additional scripts through measured language review.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

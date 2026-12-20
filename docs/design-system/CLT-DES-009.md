# CLT-DES-009 — Mobile Experience Standards

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Mobile is primary, not a compressed desktop. At 320–767 px use one-column hero and detail, mobile drawer, search full width, two-column product grids, stacked filters/checkout; allow compact single-column identity at under 360. At 768–1099 use intermediate grids, and at ≥1100 display full departments. Test 320, 360, 390, 430, 768, 1024, 1440 CSS px, including text enlargement, portrait landscape, long product names, Naira digits, keyboard and hardware/back navigation. Product image reserves aspect-ratio; controls 44 px preferred, compact inline text exceptions must still meet WCAG 2.5.8. Page never scrolls horizontally; only explicitly labelled table/operational nav may pan locally. Minimum content readable without zoom; allow pinching and browser scaling. Focus not obscured by sticky tray or notifications. Local-only assets and simple interactions: no app download or animation to discover category. Show available data before network-dependent requests; later offline search from safe catalogue read cache with stale timestamps and clear unavailable mutations. Never simulate payment retry silently. Address design later accepts phone/pickup landmark and clear regional delivery eligibility; no personal fields in fixture. No autoplay/hardware-heavy effects.

Test exact widths in Chromium plus future Safari/Firefox/mobile devices and low-memory/2G/3G cases. Use CSS responsive not device sniffing, native controls, future server-render critical content.

## Implementation

[Responsive CSS](../../design-preview/styles/preview.css) and [browser suite](../../scripts/test_preview.py).

## Acceptance

98 planned width × route cases; browser execution evidence required, no inferred pass from CSS. Verify touch, overflow, menu, content zoom, readability and actual affordable handset.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

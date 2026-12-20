# CLT-DES-004 — Chromatic Architecture

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Three complete chromatic directions: Mineral (forest-teal, charcoal, near-white), Atlantic (slate-blue, navy, cool pale background), Oxide (ochre, brown-black, warm cream). Mineral is proposed because quiet green-blue signals precision and contrasts well with neutral product photography. Atlantic is conventional technology but legible in data-intensive work; Oxide offers warm physical retail differentiation but needs careful status separation. Test real device and packaging photography in daylight, affordable LCD and monochrome print. No gradient-led interfaces. Functional semantic roles are not identical to brand colours.

| Direction | Primary | Ink | Ground | White on primary |
|---|---|---|---|---|
| Mineral | #14665C | #172321 | #F8FAF8 | 6.81:1 |
| Atlantic | #254C7C | #172630 | #F4F7FB | 8.74:1 |
| Oxide | #765027 | #30271E | #FBF7EF | 7.13:1 |

Tokens separate primitive, semantic, component. Mineral secondary deep #104B44, pale #E4F1EC, surface white, slate #465751, muted #53625E, border #D5DDD8, control border #788982, focus #1C6B9B, success #166238, warning #754B05, error #942B2B. Dark specimen uses #1B2B28 surface, #F8FAF8 text, #A8E0D0 action; not a complete dark storefront. Colour never sole signal. White/ink main pair measured 15.41:1; white Mineral 6.81:1; focus/white 5.79:1; control-border/white 3.68:1. These are mathematical sRGB checks, not whole-page WCAG certification.

## Implementation

[Semantic CSS](../../design-preview/styles/tokens.css), brand colour swatches, gallery dark specimen and token assertions.

## Acceptance

Founder selects palette; verify every state against its actual surface and photomedia, print swatches, high contrast mode and dark theme independently.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

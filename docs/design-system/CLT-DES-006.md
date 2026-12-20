# CLT-DES-006 — Design Token Specification

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

One token cascade governs all review routes. Primitives are source values; semantic roles (background, surface, text, muted text, border/control-border, interactive/on-interactive, focus, status) map to themes; component aliases (button/card) consume semantic roles. CSS custom properties are current implementation, later portable typed token JSON only if required; do not create competing token source. Spacing 4/8/12/16/20/24/32/40/48/64; radius 6/12/20, pill 999; shadows low elevation for transient UI. Content max 1320 px; gutters 11–20px small, standard responsive width; breakpoints 360, 768 and 1100; catalogue max four columns and two mobile. 44px target for primary controls; tables scroll within labelled regions rather than whole document. Motion 160ms utility; disable animation/transition with reduced-motion media query. Focus visible, no reliance on colour alone. Native controls inherit body and scheme. Dark scope overrides roles on a specimen, not globally promised. Iconography uses original 24×24 viewBox, 1.65 strokes, aria-hidden with visible/text names for functions.

Avoid raw colours except token primitives, illustrative mark SVG fixed paint and colour swatch specimens. Current CSS contains deliberate concept surfaces/inverse and prototype-specific values; audit these before extracting permanent system. Component API takes semantic state, not arbitrary theme values. Design changes: update token + tests + docs + screenshot comparisons together.

## Implementation

[Tokens](../../design-preview/styles/tokens.css) and [shared CSS](../../design-preview/styles/preview.css), no package duplication.

## Acceptance

Check contrast on token pairs, all pages at seven widths, reduced motion, focus and component states. Production handoff requires acceptance of naming and export/import strategy.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

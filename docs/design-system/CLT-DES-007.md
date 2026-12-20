# CLT-DES-007 — Component Architecture

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Use one shared local renderer and semantic CSS rather than separate account, shop and admin libraries. Buttons anchor for navigation and native button for mutations; disabled for unavailable and incompatible; no button navigation masquerading as link. Fields use label, keyboard/native select, visible focus, clear errors; radio group fieldset/legend; quantity stepper bounded 1–9; search landmark and query escaping; comparison checkbox named product; navigation current-page and mobile native dialog, focus restoration planned/test requested. Breadcrumb hierarchy and one page heading. Dialog/drawer native showModal with escape and labelled title; tooltip supplemental only; notifications polite status; empty state describes next action; loading skeleton specimen not a real pending network. Error/warning state uses text not only colour. Card includes a concept photo, brand/family, product, key fact, price, demo availability, detail action, optional compare. Gallery displays single conceptual view, no invented multiple views. Compatibility indicator reason on detail and device route. Price only formatting of validated integer fixture. Cart quantity/remove summary, no real transactions. Data tables semantic th scope, scrollable labelled regions; tabs use navigation buttons/current state rather than ARIA tab roles where no tab keyboard implementation. Pagination gallery bounded 1–3.

Later implement strongly typed React components with accessible tests and slot contracts; loading and error beyond the specimen must handle real asynchronous state, retries and race conditions. Avoid introducing a Storybook dependency for an isolated prototype; local gallery suffices for review. Controls must retain meaningful focus after rerender. For keyboard and screen reader, require correct accessible name, role, value, focus order, visible focus and state announcement.

## Implementation

[Component authority](../../design-preview/js/components.mjs), shared CSS and #components gallery; app routes use shared renderers, layout classes and fixtures.

## Acceptance

Component assertions, keyboard walkthrough, screen-reader and mobile interaction review; production component API/async/error tests pending.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

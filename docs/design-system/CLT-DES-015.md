# CLT-DES-015 — Accessibility and Performance Standards

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Target WCAG 2.2 AA, with evidence and not certification. Semantic landmarks/one h1 per route, labelled controls, native dialog focus, keyboard-only operations, Escape, skip link, focus visibility and management, informative image alt, content not reliant on color, 44px main action targets, reduced-motion, reflow at 320 and 200% zoom, readable specs, error next steps and status announcements. Contrast targets ≥4.5:1 normal and 3:1 large/non-text UI. Mathematical contrast checks across twelve selected pairs passed locally, including control border 3.68:1 (non-text); test every actual state including hover, focus, disabled, dark, image overlays; no full axe or screen reader audit in this environment. Browser suite is scripted for seven viewports × fourteen routes with keyboard & journey tests and screenshots, and initial lab LCP/CLS under throttling; local launch blocked by missing Chromium executable at /usr/lib/chromium/chromium. CI attempted on isolated existing GitHub runners; see exact-head run, no pass claimed in doc. Lab LCP ≤2500ms, INP ≤200ms and CLS ≤0.1 targets at 75th percentile real usage; test network/CPU simulation, representative device and field data. Lab cannot establish field INP. Budget concept media each <80 KB, local initial total raw asset budget 400 KB, no network dependencies. Future SSR critical content, per-image responsive loading, no unnecessary script, Web Vitals telemetry privacy-aware. Measure p75 by geography/device after release authorization.

References: WCAG 2.2 https://www.w3.org/TR/WCAG22/ ; Core Web Vitals https://web.dev/articles/vitals ; official Playwright docs https://playwright.dev/docs/intro .

## Implementation

[Local validation](../../scripts/validate_design.mjs), [browser test](../../scripts/test_preview.py) and CI workflow. Math/logic tests performed; actual browser evidence pending exact candidate CI.

## Acceptance

Require resolved browser execution, automated accessibility checks and manual keyboard/screen-reader/touch/zoom, measured lab and field performance at appropriate maturity. No conformance or production claim.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

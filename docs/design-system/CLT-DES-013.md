# CLT-DES-013 — Administrative Experience

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Operations interface must not be confused with store marketing. Proposed workstation: compact role-aware navigation, overview with meaningful metric definitions, catalogue/search, variants, media/provenance, specifications, compatibility, pricing, inventory ledger/reservations, orders, customers, suppliers/procurement, returns, warranty/support, reporting, permissions and audit. For catalogue list use identity, publish/evidence state, version, owner; detail split evidence from edit, require review and typed inputs. Inventory display on-hand/reserved/available by warehouse, do not allow freehand total overwrite; corrections are audited ledger movements. Order detail immutable commercial snapshots, fulfillment and payment states separate, actions permission-gated server-side, confirmation for irreversible commands. Financial and PII restricted by scope, export audit and redaction, no real identifiers in public fixtures. Supplier terms private. Permission management deny-by-default, step-up for high-risk flows, maker-checker, outbox and reconciliation. Table headers, keyboard controls, explicit pending/error/empty and sort/filter state, no fictitious business metrics.

Prototype is 18-section public read-only synthetic **mock**, overview and example catalogue-style table, section navigation and empty/illustrative state. It has no auth and no admin mutation surface; not a deployable Admin. Production path would be protected server layouts and policy-tested RLS; UI never authorizes. New admin route must not disclose data even through cache or deep links. Independent security tests required.

## Implementation

[Admin mock route](../../design-preview/README.md); canonical transaction/security authorities CLT-013/019.

## Acceptance

Review hierarchy, dense table scrolling, labels and state clarity; test role policies and audit on isolated infrastructure after explicit mandate. Never grant admin access on prototype.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

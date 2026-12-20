# CLT-DES-017 — Design Acceptance Register

**Authority:** CLT–GENESIS–003 design candidate, subordinate to founder authorization and CLT–GENESIS–002. **Revision:** 0.1 · 2026-12-20. **Status:** proposed / reversible; not an accepted standard.

## Scope and requirements

Candidate scope is design-only, no production services. Baseline recovered by comparing 35 existing blobs to predecessor, public-safe boundary retained. Current review verdicts at local evidence checkpoint (CI may subsequently add evidence only against exact candidate; report run externally, do not pretend it has passed):
| Gate | Verdict | Evidence / remediation |
|---|---|---|
| A Institutional alignment | PASS | Candidate compatible with CLT-006/009/010/011/016; no foundation supersession |
| B Identity integrity | PASS | 6 vector alternatives, lockups and usage provisional; no legal clearance |
| C System integrity | PASS | shared tokens/markup/CSS and gallery; token assertions |
| D Commerce experience | BLOCKED | representative journeys implemented, browser acceptance required |
| E Mobile responsiveness | BLOCKED | widths scripted; absent local browser binary |
| F Accessibility | BLOCKED | 12 contrast pairs and semantics verified only; browser/AT audit incomplete |
| G Engineering quality | BLOCKED | 9 Node tests and syntax/structural checks; browser CI evidence needed |
| H Performance | BLOCKED | asset byte sizes measured; browser LCP/CLS/INP not measured locally |
| I Independent acceptance | BLOCKED | independent reviewer not assigned, exact candidate unreviewed |
| J Founder authorization | BLOCKED | no permanent mark/palette/merge permission |

Stage scope: architecture/design and representative fixture engineering, no operational readiness. A/B/C are narrow candidate existence/alignment checks, not permanent approvals. For W8, browser suite uses Chromium via Playwright and 98 representative width×route checks, synthetic data, four journeys, desktop/mobile screenshots. Local launch executable missing. Initial remote run 50558547196 reached Chrome but failed when an open dialog intercepted the mobile menu; corrective candidate adds explicit Tab wrapping/Escape, closes dialogs on route transition, and keeps diagnostic screenshots. Re-run against the exact updated head; independent manual audit required. Any failed gate must be remediated and retested exact candidate. Founder may select or reject any candidate without approval to merge. Next CLT–GENESIS–004 only after dependencies reviewed, backend design/isolated migration/test authority explicitly agreed; no hosted database implicit permission.

## Implementation

[Node tests](../../scripts/validate_design.mjs), [browser script](../../scripts/test_preview.py), [governance](CLT-DES-016.md).

## Acceptance

All unresolved gates remain BLOCKED until evidence; update with actual command, run, commit, result, reviewer and approval. Do not claim production deployment, accessibility certification or commercial operation.

## Status and revision

2026-12-20 — Initial candidate specification. Independent review and founder decisions remain open. Architecture authority is the canonical institutional documents; no live deployment, transactions or irreversible brand decisions are authorized.

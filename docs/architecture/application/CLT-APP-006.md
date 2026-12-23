# CLT-APP-006 — Evidence governance, experience performance and reconciliation readiness

**Revision:** 0.1 — 2026-12-22 (founder execution client date)  
**Authority:** Scoped isolated Genesis-005AE–005AH engineering candidate; no production, hosted activation, independent acceptance or merge authority.  
**Classification:** Public-safe implementation and synthetic fixtures only.  
**Dependencies:** [CLT-APP-005](CLT-APP-005.md), [CLT-APP-004](CLT-APP-004.md), [CLT-023](../../governance/CLT-023.md).

## 005AE — Versioned private evidence workflow

The governed intake and existing variant/device registry remain canonical. Private append-only evidence versions record **synthetic** source references, illustrative media references and proposed compatibility claims bound to a variant, exact Nigerian registry device and feature. The database allocates monotonically increasing revisions under a variant row lock; independent review/rejection and revocation append decisions to the exact version. A new version immediately supersedes the old decision and begins pending. A maker cannot review their own version even if they hold both roles. The queue returns current versions only, with sentinel bounds (30 variants, 50 devices, 50 records), and excludes personal actor IDs and actual document locations.

Existing catalogue.manage and catalogue.review permissions govern creation and decisions, with compatibility.verify additionally required for compatibility decisions. Only the maker of an existing governed, enabled, nonpublished variant may propose a version. Live AAL2 role checks, active identity, activation and receipt replay are rechecked in PostgreSQL. New private relations are RLS-enabled, explicitly closed to client roles, activation-guarded and append-only; narrow invoker API wrappers are authenticated-only. A bounded signed UI at /admin/evidence shows pending/approved/rejected/revoked states and hides self-review controls. Approval is labelled synthetic and never changes product publication, source certification, media licensing, product documents, product media or customer-facing compatibility.

### Storage and fidelity boundary

No upload, signed URL, real file, source content, invoice, manufacturer assertion, actual copyright grant, checksum of external bytes or private document path is accepted. Existing supplier-documents and product-drafts buckets stay private with no new client access. Future actual file handling requires immutable object-version/byte digest verification, variant/rights/licensing provenance, inspection, expiry, least-privilege per-object access, safe scanning and signed independent decision records. Do not promote these markers into verified real evidence. Real product/media rights and the seven commercial evidence categories in CLT-APP-005 remain BLOCKED.

## 005AF — Catalogue efficiency and inclusive navigation

The catalogue formerly issued up to 12 per-product compatibility RPCs after a user selected a device. The new bounded batch RPC accepts at most twelve unique variant UUIDs and a known feature, calls the same existing public compatibility function, and returns the requested sequence. The application strictly validates response length, ordering and states; malformed or unavailable results become unknown, never a new compatibility claim. It reduces application/network round trips for a full page from twelve to one; server-side cost and real network latency must still be measured independently in an authorized environment. No third-party runtime package is added.

Staff operation navigation is capability-aware rather than advertising every protected operation. The shared skip target is keyboard focusable, individual catalogue links have product-specific accessible descriptions, evidence/assessment cards wrap on narrow screens, and reduced-motion preferences are retained. Browser tests cover responsive widths, public navigation/landmarks, keyboard skip and unauthenticated denial for all listed staff/account/cart paths; native signed tests add evidence record creation and maker restriction. This is not WCAG certification or an externally measured Core Web Vitals result.

## 005AG — Independent reconciliation assessment

Synthetic settlement discrepancies are not written off or closed. Authorized finance officers can record an immutable investigation disposition (investigate, escalate or request a corrected statement). A new least-privilege reconciliation_reviewer role carries only finance.exception.review and uses existing governed two-governor staff appointment. It can acknowledge or reject an assessment only if the checker is not the maker. Role metadata is installed transactionally under migration-owner DDL locks with temporary guard suspension on the same static role/permission reference tables; each guard is restored before commit. No users are assigned new privileges by migration.

The bounded queue exposes only unresolved NGN settlement:synthetic-* exceptions and exact expected/observed integer minor-unit strings, no provider reference or actor IDs. Decisions do not update resolved_at, settlement, postings, payment, order or refund state. A rejected assessment leaves the original discrepancy open for separately authorized follow-up; financial correction and repeated assessment history remain future work. Signed acceptance tests check live role, self-review denial, replay, no financial mutation, read-only denial and no client table access. The existing maintenance/recovery/reconciliation workflow is preserved.

## 005AH — Full-repository scope and launch gating

The [repository completion register](../../governance/repository-completion-register.md) inventories public, customer, staff, data, operational and infrastructure surfaces. Exact-head CI is required for document structure, pinned dependencies, unit/type/build, disposable native database reconstruction, advisor/lint, recovery, signed API, and browser acceptance. Test results must be recorded against the actual commit rather than claimed here. Independent security/architecture review, founder merge, hosted migration dry-run and restore evidence, real rights/qualified supply, regulated commercial and payment/provider acceptance remain explicitly separate.

Rollback before merge: revert or correct source changes on the scoped draft branch. Database migration is additive and must not be destructively reversed on a real environment. For any authorized future schema rollout, use backup/restore rehearsal, read-only deployment, independent approval and forward remediation rather than deleting append-only records.

References: [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [Data API security](https://supabase.com/docs/guides/api/securing-your-api), [Supabase changelog](https://supabase.com/changelog), accessed on execution date. No hosted system was changed.

# CLT-APP-005 — Commercial launch readiness, controlled evidence review

**Revision:** 0.1 — 2026-12-21 (Africa/Lagos)  
**Authority:** Scoped, isolated application candidate; no founder production, hosted or merge approval.  
**Classification:** Public-safe; only synthetic test data.  
**Dependency:** [CLT-APP-004](CLT-APP-004.md), [CLT-023](../../governance/CLT-023.md).

## 005AD — Catalogue publication evidence and separation of duties

The existing PostgreSQL intake remains the sole authority. An approved synthetic draft is not a qualified product, a Cletran Verified determination or authorization to publish. No new API, database relation, role, grant, activation mode, storage policy or mutation is introduced. All eleven preceding migrations remain unchanged.

The isolated staff expansion page now interprets the existing role-scoped intake and specification queue using a strict bounded decoder. It checks product/variant identifiers, synthetic names and SKUs, known lifecycle states, distinct maker/reviewer eligibility, expected specification value kinds, duplicates and orphan rows. A malformed queue cannot offer submission or review; a specification sentinel means the full list is unavailable, so controls are withheld rather than presenting a partial view as complete. A view with no required rows explicitly defers to the database. The approved state does not fabricate a score from specifications omitted by the API.

For each pending draft, the screen explains missing or ill-typed listed values, then exposes the existing submission control only for the maker with the required capability. An under-review draft offers the existing review control only to a distinct authorized reviewer, subject to the database's live checks. The database still checks state, maker/reviewer identity and evidence at mutation time; this display is not an authorization mechanism, proof of evidence origin, inventory authority, or a replacement for the product transition guard. The application explicitly labels publication blocked. No publish action is added.

### Evidence requirements for the real publication gate (not yet implemented)

| Evidence | Required authority and decision | Release eligibility |
|---|---|---|
| Supplier and source | Qualified vendor, product identity and exact model/variant, verified invoice or manufacturer confirmation; independently reviewed | Not established by synthetic references |
| Technical specification | Versioned source, unit, type, date, exact variant and independent reviewer | Listed values alone do not establish source authenticity |
| Media | Product/variant correspondence, source/license or signed permission, approved accurate imagery, accessible description | No media rights inferred |
| Compatibility | Feature-specific evidence, device model and region, provenance, limitation/confidence state | Unverified never promoted to verified |
| Quality and warranty | Documented inspection, safety compliance applicable to market, approved warranty issuer/terms and returns process | No declaration of certification |
| Commercial | Authorized current price, availability, stock authority, tax and transparent terms | No payable access until separately approved |
| Governance | Eligible active maker and distinct independent checker, immutable evidence review and version-specific approval, audited transition | Publication and commercial activation blocked |

Sensitive evidence contents and actual product/supplier terms must be retained within the approved private data boundary, not public Git. Future workflow must bind reviews to the exact source/version, invalidate approval when material evidence changes, prohibit self-review, support revocation and record auditable publication decisions. A real publication review must never accept synthetic evidence. Product removal or evidence expiry must not rewrite completed orders or snapshots.

## Validation and subsequent packages

Unit tests cover strict decoding, missing and malformed data, boolean false and integer shape, dual-role maker separation, approved-but-blocked status and bounded truncation. The signed native browser acceptance adds a draft/specification/submission journey and ensures maker review and early submission are absent. Existing SQL and signed API acceptance remain authoritative; the complete GitHub workflows must execute against the proposed exact head. Separate independent review is required before technical acceptance.

- 005AE: authenticated, private media/compatibility and source-evidence workflow; define storage access, immutable review, invalidation and revocation before enabling any publication path.
- 005AF: complete mobile and low-bandwidth catalogue/product/cart experience, keyboard/screen-reader flow and measured budgets using approved synthetic fixtures.
- 005AG: operational readiness and settlement exception queue/disposition, independent resolution, reconciliation proofs and recovery rehearsal (simulation only).
- 005AH: exact-commit CI, independent review, hosted preflight gate inventory and founder decision. No hosted changes, commercial release, deployment or merge implied.

Rollback: revert the application/documentation commit on the scoped draft branch; no migration rollback or mutation of existing records is needed. Preserve database authorization and the existing activation boundary. Founder and independent review remain BLOCKED until separately recorded.

References for preserving the existing authorization boundary: [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security), [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api), [Supabase changelog](https://supabase.com/changelog) (accessed 2026-12-21). No Supabase behavior or dependency is changed by this increment.

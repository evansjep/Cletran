# CLT-APP-004 — Advanced commerce discovery, care and operational reads

Authority: isolated Genesis-005J–005N candidate, dependent on accepted 005E–005I exact candidate 4a170cc9815a7a287be040a60292028b82454f07. No hosted activation or merge. See [CLT-APP-003](CLT-APP-003.md) and [local application runbook](local-application-runbook.md).

## Implementation and boundaries

| Package | Implemented and acceptance target |
|---|---|
| 005J | Public technical specifications through security-invoker API projection. Only currently listed NG variants; typed values, bigint transmitted as text, internal source references not exposed. Comparison of two or three exact published variants from current catalogue page. No invented values, unavailable/missing clearly distinguished. |
| 005K | Feature-selectable compatibility checks (charging, physical fit, wireless) through existing deterministic RPC. Technology-set review uses individual charging results only, incompatible takes precedence, unknown fails closed, estimated one-of-each price from canonical records. No new bundle SKU, discount, joint compatibility assertion or stock reservation. |
| 005L | Customer-scoped shipment activity, support-case and return summaries. No private descriptions, operator identifiers or reasons in exposed views. Request preparation guide only; submission, refund or repair not activated. Existing order and warranty authority remains. |
| 005M | Read-only staff catalogue and scoped inventory RPCs. Existing live AAL2 and permission gates, warehouse assignments checked. No new role, permission or write authority; no broad staff RLS on public catalogue tables. |
| 005N | Operations overview with bounded 50+1 row reads and explicit truncation, no implicit total. Inventory balances transported as exact bigint strings and validated; no finance or audit control. Staff enrollment/MFA experience remains external to this app. Dedicated negative tests, updated migration inventory, and release gate. |

## Database migration and security

Eighth forward-only candidate migration, `20261220134324_bounded_commerce_read_surfaces.sql`, leaves all seven preceding migration files unchanged and creates no table, write command, credential, role or production setting. It grants narrow public spec and owner-only shipment read surfaces. Existing customer return and case RLS predicates remain authoritative; projections omit sensitive information. Private stable definer staff functions with empty search path and explicit ACLs use existing live permission and assigned warehouse checks; API wrappers are invoker. No public catalogue policy widening. No change to activation state or Supabase configuration. Native acceptance validates direct API, owner boundaries, staff AAL1 denial, synthetic AAL2 SQL-policy checks and revocation. A real signed AAL2 browser journey remains unverified unless demonstrated separately.

## Acceptance and limitations

Run npm test, npm run typecheck, npm run build, structural validator, and all exact-candidate isolated workflows. Specifications limited to 150 rows total for up to three IDs; comparison picks only within current page. Customer histories show up to 30 recent rows and do not claim a complete event history. Staff overview shows up to 50 per section, no edit or write action. User-submitted care requests, staff MFA enrollment and live operations not activated. Native migration dry-run and comprehensive hosted backup/restore remain blocked; new migration must be included in a fresh native dry-run and reviewed before any hosted write. Rollback via reviewed forward correction or unmerged branch abandonment, never mutate hosted history. Independent review and founder merge decision are separate.

## References

- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Securing the Data API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase changelog](https://supabase.com/changelog.md) reviewed 20 December 2026.

## Revision history

20 December 2026 — proposed isolated data-read and experience continuation. No production claims.

### Genesis-005O–S controlled operations candidate (2026-12-20)

This continuation supersedes the earlier read-only experience limitations in this document only for explicitly scoped development commands. Hosted activation is still blocked.

- Account security uses real local Supabase TOTP enrollment and challenge verification. Secret is displayed only at setup, not stored by the application; no verified-factor removal/recovery is exposed. Staff permissions remain separate live database assignments. The UI must not treat enrollment as staff authorization. Before hosted staff activation, establish controlled initial staff-factor enrollment/role assignment and recovery with independently accepted identity proofing; an existing password alone is not sufficient to bootstrap a production privileged identity.
- Care: local customer-owned support and warranty review requests, and bounded shipped-item return requests. No return approval, warranty decision, refund or replacement is issued by a request.
- Operations: permission-gated catalogue submission/review (no publication), warehouse-scoped purchase-order decisions and quarantine receipt/inspection, and NGN synthetic settlement reconciliation. All authoritative operations use the existing database commands behind one allowlisted, typed API and actor-scoped durable replay receipt. The new table is private, RLS-enabled, activation-guarded and append-only. Replay checks current live actor, role and warehouse; mismatched key/payload is rejected. Reason text remains in the underlying domain records, not in the replay receipt.
- Procurement draft creation, supplier qualification, real purchase ordering, inventory adjustment, refund approval, customer credit, genuine settlement and verified-factor recovery are deferred. Bounded queues are not complete operational reports. Local development only; no hosted config or migration applied.
- Acceptance: signed TOTP and signed Data API tests, denial of ordinary/AAL1 users and cross-warehouse operations, replay and conflict tests, ledger and activation tests, type/build/browser CI and independent review of exact candidate. Prior accepted migration order is preserved; the ninth migration is forward-only and generated using the pinned CLI on an isolated runner. Founder merge and hosted activation remain blocked.

### Genesis-005T–X operational governance continuation (2026-12-20)

Proposed bounded local successor to independently accepted PR #8. The existing signed identity, private domain commands, single ledger and default read-only activation remain canonical. Staged work: (T) independently evidenced staff identity and role lifecycle, separating appointments and approval, no browser-controlled privilege or automatic recovery; (U) qualified supplier and scoped draft procurement, evidence review; (V) quarantined return disposition and simulated refund request/approval, no external payment execution; (W) bounded role-scoped operational views and action journeys; (X) exact-candidate CI and separate independent review. Existing migration history remains intact. No hosted connection, migrations, deployment, external payment, supplier contract or merge authorized. Production onboarding, verified-factor recovery and release require separately approved controls and hosted acceptance.

**Implementation inventory (005T–X):** migration `20261220185200_institutional_operations_governance.sql` adds four private, activation-guarded RLS tables for factor binding, appointments, supplier decisions and refund-to-return links. The existing actor/request replay table is retained. `api.submit_institutional_operation` exposes an allowlist and `api.institutional_queue` exposes bounded role-scoped reads. Staff permissions require the active bound verified TOTP factor to match the actual live AAL2 Auth session factor for governed identities. Legacy unbound roles are tolerated solely under synthetic activation for earlier isolated tests; never for governor access. Two governors are owner-bootstrapped only in disposable tests. Appointments require distinct authorization; suspension cancels pending appointments and recovery requires a fresh appointment with a different verified factor. This does not establish real staff identity proofing or account recovery. Supplier qualification is independently decided, and decisions serialize against PO approval/order; purchases remain draft/simulated and scoped to one assigned warehouse. The five underlying purchase-draft, return-receive/inspect and refund request/approval functions have their client execution grants revoked; isolated owner tests preserve domain invariant coverage. Command-level audit records retain the submitted decision reason. No supplier communications, credentials, private contact data, or external refund instructions are accepted. Return receipt uses quarantine, independent inspection uses the existing stock ledger, and refund value derives from immutable item snapshots. Approval does not complete or post a refund. Care transitions are limited to open → review → resolved → closed. The existing review workflow remains the catalogue evidence baseline; complete evidence ingestion and supplier records remain future work.

Frontend: `/admin/governance` uses session-verified server actions and the shared operation replay authority. It provides bounded queues for appointments, supplier decisions, draft procurement, return disposition, care cases, refund review and reconciliation exceptions. Source-of-truth decisions remain in PostgreSQL. It does not expose factor secrets, customer descriptions, supplier contacts or settlement identifiers. Unit tests, signed API synthetic flows and browser role-gated navigation are required; source changes alone do not establish acceptance. No hosted writes, migrations, deployment or merge.

**Recovery and approval:** The only enabled write mode is owner-controlled synthetic activation, preserved from preceding migrations. Production staff onboarding and evidence validation remain blocked; the hosted database must not receive this migration before a separately approved native dry-run, backup/recovery assessment and exact-candidate independent acceptance. Production identity proofing and recovery operation, browser mutation depth and production payment settlement remain subject to further validation.


### Genesis-005Y–005AC controlled continuation

Scope: evidence-backed catalogue drafts, governed warehouse assignment/revocation, simulated fulfillment lifecycle and organization-scoped quote workflow. Shared replay, authoritative inventory, immutable commercial snapshots and local synthetic activation remain canonical. No publication, contract, spending, hosted changes, provider integration, deployment or merge. Exact-candidate CI and independent review are required.

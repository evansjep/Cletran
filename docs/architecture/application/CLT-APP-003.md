# CLT-APP-003 — Progressive local commerce and recovery assurance

Authority: isolated proposal under Genesis-005E–005I, on exact 005C candidate 32dd0cdc9af4b0df973b4a5f6ffb51f4c75c6a20; hosted activation and merge remain blocked. No schema, provider or permanent brand decisions changed. Dependency: [CLT-APP-002](CLT-APP-002.md), [local application runbook](local-application-runbook.md), [data recovery](../data/CLT-DATA-021.md).

| Work package | Implementation | Acceptance |
|---|---|---|
| 005E — recovery evidence | Synthetic-only reference-data CSV logical export and import to a session-local temporary table; content and SHA-256 compared, no source changes; target exact loopback only. | 3 boundary unit tests; CI exercises actual round trip. Not a complete database backup, hosted recovery point, Auth/Storage restoration or native hosted dry-run. Those remain BLOCKED. |
| 005F — catalogue discovery | Stable server-side filtering by allowlisted name/SKU/variant field, bounded 12-result pages, stable name+variant and price sort, exact variant lookup even outside first page. No new RPC or database schema; queries use existing public RLS view. | Unit boundary tests; synthetic multi-page fixture and exact detail browser tests. |
| 005G — device selection | Select exact device from public regional registry, run bounded charging checks per page; all four evidence classifications and unavailable state, no implication of universal compatibility. | Synthetic real API and browser verified/incompatible journeys. Registry capped at 100, not a full compatibility search engine. |
| 005H — order records | Cart exact variant lookup (≤100); no unsafe overflow/currency/quantity; immutable customer order detail displays taxed item total, included tax, delivery and order total, verifies coherent snapshots. | Unit arithmetic tests, native order browser journey and other-user rejection through existing RLS. |
| 005I — warranty record | Customer-owned fulfillment warranty record route, historical terms remain visible if current catalogue is absent; no live repairs, claims or protection products. | Native browser owner access and cross-user denial; legacy signed API and revocation tests preserved. |

## Runtime boundaries

The database remains authoritative. Queries use existing API views with invoker RLS, signed server sessions and public read-only catalogue; no privileged credentials in application. Invalid/absent other-customer record is not distinguished from a nonexistent record, and query errors do not become fake data. Only local mode permits mutation. Development-only prices and synthetic records remain labelled. Existing seven migration bytes are unchanged; no seed/config push, no hosted application or test data.

Pagination is bounded, not unbounded export; changing catalogue rows between pages may shift ordering. Product search uses one selected field, not ranked multi-field search. Currency display is NGN-only for canonical Nigeria launch; exact BigInt whole/fraction formatting preserves kobo even at the safe-integer boundary. Device results are charging guidance only. Order and ownership account list still returns at most 30 recent records, and address/payment/fulfillment integration or customer service activation remains future authorized work.

## Acceptance and recovery

Run npm test, npm run typecheck, npm run build, python3 scripts/validate_foundation.py and isolated application/database workflows. The recovery rehearsal script is designed for synthetic local CI only; no exported data persists after success. A representative temporary table import is not a disaster recovery drill of the managed project. Before hosted writes, obtain successful native migration dry-run, encrypted comprehensive backup and full isolated restore, platform advisory and API/Auth checks, independently inspect evidence, and get separate founder authorization. Never expose clt. No hosted activation, production or merge.

## Revision history

20 December 2026 — proposed Genesis-005E–005I isolated continuation; implementation acceptance requires exact candidate CI and independent review.

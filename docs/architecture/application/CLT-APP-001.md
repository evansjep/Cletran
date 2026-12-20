# CLT-APP-001 — Local-first commerce application integration

Status: reversible engineering candidate; founder authorized repository/application engineering, not hosted migration, production changes or merge. Genesis-004 draft PR #3 is the dependency; Genesis-003 draft PR #2 remains a sibling with provisional identity. Only selected candidate brand assets and photographs (clearly conceptual) are reused. No approval of the identity is inferred.

## Authority and scope

One Next.js App Router application, Supabase Auth and PostgreSQL, with an explicit allowlist of exposed API views and functions. The original application depended on the five Genesis-004 candidate migrations and one forward migration. Genesis-005C revises only never-hosted draft ACL statements and adds a seventh migration; see [CLT-APP-002](CLT-APP-002.md). The database remains the pricing, inventory, order and payment authority. No payment processing, privileged administration, cloud writes, delivery or real customer onboarding is activated. No browser service-role key or database password is required.

The founder classifies the existing Supabase project as **development**; it is not production or the local environment. The designated project reference is lmsjrcbifnshsrdsfgdr. A read-only configuration is allowed for catalogue checks only, with exact hostname enforcement. Auth, cart, checkout and account operations are available only against the isolated loopback instance. The application defaults to local mode and blocks misconfigured/privileged credentials. The key role check is a misconfiguration guard, not signature authentication; the Auth server verifies tokens.

## Implementation boundaries

- `app/`: corporate entry, catalogue, detail, compatibility, local registration and sign-in, cart and ownership account. Corporate and shop share one navigation; no competing application.
- `lib/supabase/server.ts` and `proxy.ts`: SSR session cookies, trusted getUser, refresh on local requests only. All account routes and mutation actions enforce current Auth session via the API. Local confirmation uses a fixed loopback callback; no external next/redirect parameter.
- `lib/catalogue.ts`: anonymous catalogue and device registry reads from invoker views; compatibility RPC calls deterministic evidence-backed rules. Error and unconfigured states render without manufactured inventory or prices.
- `supabase/migrations/20261220012016_application_transport.sql`: six explicitly granted invoker RPCs, live-session guard, four invoker views, constrained device and pickup read policies. Existing private-schema commands enforce ownership and transaction integrity; direct writes are not granted. The private schema remains unexposed. Application checkout uses only local simulated pickup, signed customer identity, server-calculated price and reservation, and request idempotency. No real provider session is created.
- `public/`: provisional Genesis-003 lockup/fav and Manrope (OFL included), original concept illustrations. Product records without verified images show placeholders, not fabricated stock.
- `scripts/prepare-local-acceptance.mjs`: synthetic signed users and native PostgREST security tests, only on disposable local stack. Service credential stays in test harness memory. No real credentials in source.
- `tests/` and workflow: mode guard, responsive routes, signed account-to-reservation flow and customer isolation. Existing SQL suites remain intact.

## Risks and release gates

Checkout estimates are limited to NGN retail prices in the initial catalogue page (up to 100 variants), quantities capped at 100, and no actual payment. Tax treatment follows the existing tax-inclusive database calculation; no statutory tax claim. Search/filter is bounded local presentation, not complete indexed search. The platform does not yet implement paging, account recovery, MFA enrolment, staff dashboards, provider settlement, production storage, customer deletion and operational monitoring. The revised candidate requires a live signed session for all private read scopes and mutations; direct API writes are blocked by the database activation guard until explicitly enabled for isolated synthetic data. Validation and limitations are recorded in CLT-APP-002. Staff permissions and financial commands stay private. A local test success is not independent approval or hosted readiness.

Hosted activation requires a separately authorized migration preview, review of schema exposure (api only), production-safe configuration (no seed or localhost callbacks), exact SQL/CI acceptance, rollback and backup plan, and founder approval. No remote schema pull or history recording is authorized. Do not push local config blindly. Do not create a separate todos table: verify the canonical catalogue using the synthetic fixture locally and existing published catalogue only in development after explicit activation.

## Run and validate

See [local application runbook](local-application-runbook.md), [data integration contracts](../data/CLT-DATA-022.md) and [AGENTS](../../../AGENTS.md). See the exact draft PR's checks for results, not an assertion in this document. Review the candidate SHA independently before any merge or hosted activation.

## References and revision

Supabase official [Next.js SSR guide](https://supabase.com/docs/guides/auth/server-side/nextjs), [local development](https://supabase.com/docs/guides/local-development), [CLI](https://supabase.com/docs/reference/cli), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [API keys](https://supabase.com/docs/guides/api/api-keys). Next.js [App Router](https://nextjs.org/docs/app). Reviewed 20 December 2026. Revision 0.1: local connection and application transport candidate; no hosted change.

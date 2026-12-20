# Local-only Cletran database runbook

**Authority:** Genesis-004 draft; do not link, create, provision, push or reset a hosted database. Repository remains public. This is not a production setup guide.

## Baseline and isolated environment

- Main verified at 1b2601f53d45f641f30658f28bf7bef03624be6b.
- Base Genesis-002 PR #1 (unmerged), 6f548158e4f458897d3469bf7cc35212179d2f79; Genesis-003 PR #2 (unmerged) d57980f14131a0f94f7258805748b9b929d7897e is a sibling. Its prior CI run 50558694228 passed 98 viewport checks, 8 journeys and 9 Node tests; it is not database evidence.
- No dedicated Cletran project found via read-only connected project list. Do not use unrelated projects.
- Pin CLI 3.7.0 (2026-12-17), Linux AMD64 release SHA-256 d2e87eaf79f96dce47c3fbfb116e0e83afdd8d4bc8c5ef83261d4eb074e6b3c1; confirm local version and Docker requirements. PostgreSQL 17. Shared authoring workspace lacked CLI/PG/Docker; exact-head CI attempts local runtime.
- The five migrations are manually versioned standard SQL files because authoring CLI unavailable. Nothing has been applied to hosted systems. Seed enables synthetic NG retail locally only, users have no actual passwords; exclude seed during any future hosted activation.

## Commands

In an isolated checkout on a machine with local Docker, supported CLI and psql installed, verify project_id cletran-local-only and loopback DB before using:

```sh
supabase --version
supabase start
supabase db reset --local
supabase migration list --local
export CLETRAN_LOCAL_DSN=postgresql://postgres:postgres@127.0.0.1:54322/postgres
psql -X -v ON_ERROR_STOP=1 "$CLETRAN_LOCAL_DSN" -f supabase/tests/transactional.sql
psql -X -v ON_ERROR_STOP=1 "$CLETRAN_LOCAL_DSN" -f supabase/tests/edge_cases.sql
psql -X -v ON_ERROR_STOP=1 "$CLETRAN_LOCAL_DSN" -f supabase/tests/storage.sql
python3 scripts/test_concurrency.py
python3 -m unittest discover -s scripts -p test_simulated_payment.py -v
supabase db reset --local
supabase db lint --local --level error
supabase stop --no-backup
```

The DSN is the documented disposable local default, never a hosted credential. Never publish CLI status output or service keys. On existing local workspaces ensure reset cannot destroy anyone else's work. CI uses disposable runners and no external account tokens; tests include real transactions only when initialization succeeds.

## Access design

`api` read views are security-invoker; `clt` is intentionally not exposed by the Data API. Commands require authenticated database role and verified caller identity or restricted integration service; direct SQL with supplied session claims is **test-only**. Genesis-005 must design and verify an application mutation transport that cannot spoof caller claims. Service keys are not browser credentials. Supabase Storage public media is read-only, customer evidence restricted by owner path. Upload/scanning workflows remain blocked.

## Security and operational gaps

No production credentials, hosted Auth, live webhook, real order or supplier contract. Test fixtures are not market facts. No financial/tax/legal certification. Address delivery, actual provider webhook and settlement reconciliation, payment/session retries, inventory transfers, automated expiry/outbox workers, B2B purchasing, catalogue onboarding and private upload workflows need controlled commands and tests. Require independent exact-SHA review before founder merge; before hosted development separately authorize creation of a Cletran-owned project, region, plan, credentials through a secure channel and local-to-hosted migration review. Backup/restore drills required before commercial use.

Official guidance: [Supabase local development](https://supabase.com/docs/guides/local-development), [migrations](https://supabase.com/docs/guides/deployment/database-migrations), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [Storage access control](https://supabase.com/docs/guides/storage/security/access-control), [testing](https://supabase.com/docs/guides/local-development/testing/overview), [backups](https://supabase.com/docs/guides/platform/backups), [changelog](https://supabase.com/changelog). Accessed 2026-12-20.

CLI v3 migration reference: [Migrating to Supabase CLI v3](https://supabase.com/docs/guides/local-development/cli/migrating-to-v3). Initial CI run 50562326632 rejected the deprecated inbucket configuration before starting PostgreSQL. It was replaced by local_smtp and config validation added; the initial failure is retained as evidence, not hidden.


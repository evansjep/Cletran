# Cletran local application runbook

The repository's working candidate is not a production release. Use Node 22+ (Node 24 recommended), npm and Docker running locally. A committed lockfile and Supabase CLI dev dependency are authoritative. The existing supabase directory means initialization is unnecessary.

```bash
npm ci
npx supabase config validate
npx supabase start
npx supabase db reset --local
npx supabase status
cp .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the ignored .env.local using the disposable local publishable (or legacy anon) key from your own terminal. Keep CLETRAN_MODE=local and NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321. Never paste keys into chat or commit env files. No privileged key or DB password is required.

```bash
npm run dev -- --hostname 127.0.0.1
```

Visit http://127.0.0.1:3000 and /shop. Synthetic catalogue contains one published charger and one hidden draft; fixtures are not commercial inventory. Register a synthetic account and open the local email inbox (local SMTP URL from status). Confirm via callback; sign in, open a product, check Demo A/B compatibility, add to cart, reserve simulated order, cancel. The app cannot charge a real payment. Local SMTP configuration uses the current supported CLI keys. Use a disposable password, never a production identity.

```bash
npm test
npm run typecheck
npm run build
python3 scripts/validate_foundation.py
```

Browser checks: install Chromium through Playwright or set CLETRAN_CHROMIUM_PATH to the installed Chromium executable. With no environment variables configured, npm run test:e2e checks responsive and disconnected states; native browser and signed API acceptance run in the application-validation GitHub workflow on a fresh disposable stack. Do not run the synthetic CI preparation script against a hosted instance. Database suite remains in the existing local database workflow. Stop the local stack with `npx supabase stop`; don't reset any hosted database.

## Hosted development (read-only until separate approval)

The designated existing Cletran project is development, not production. For later read-only checks, use CLETRAN_MODE=development-readonly, its exact Supabase HTTPS URL, and the project publishable key in a separately ignored env file. Do not copy live credentials into the repo. This mode cannot register/sign in or initiate cart/order actions. Empty schema = no catalogue yet. Do not instantiate a dummy todos table on the hosted project. The branch does not require an OAuth login to run locally; connected Supabase tooling permits read-only inspection. For CLI access later run `npx supabase login` in your own terminal, then `npx supabase link --project-ref lmsjrcbifnshsrdsfgdr`. Stop before any push, pull that records history, or config change. Link metadata is ignored.

Before hosted migrations, review the exact migration inventory, compare the current hosted history, and obtain explicit approval to perform a remote dry-run and then apply only the approved migration set. Never push the synthetic seed or local config; apply hosted environment-specific settings only after separate review. No hosted deployment, database reset, Auth settings or Edge Function deployment is authorized. Repository pull requests remain unmerged pending independent review and founder approval.

## Security and maintenance rehearsal (Genesis-005C)

In an isolated disposable local stack, confirm the schema is read-only without synthetic data:
```bash
npx supabase db reset --local --no-seed
psql -X -v ON_ERROR_STOP=1 postgresql://postgres:postgres@127.0.0.1:54322/postgres -c "select mode from clt.activation_state"
npx supabase db reset --local
export CLETRAN_LOCAL_DSN=postgresql://postgres:postgres@127.0.0.1:54322/postgres
psql -X -v ON_ERROR_STOP=1 "$CLETRAN_LOCAL_DSN" -f supabase/tests/security_activation.sql
python3 scripts/run_local_maintenance.py
```
The second local reset alone loads explicit synthetic fixture activation. The optional local `--interval 60` runner remains on loopback only. A read-only or mismatched ledger tick must fail closed; inspect the database and alert rather than adjust stock automatically. Worker execution is bounded, serialized and service-only. Do not expose the private schema to run it. Any hosted scheduler configuration requires separate approval, a non-public worker identity, reviewed timeout/backoff, heartbeat, backlog and alert handling.

Before a future hosted migration, inspect the exact project and migration history, available backup/restore service and retention in the dashboard. Verify a recoverable pre-change snapshot/export, isolate restoration and confirm migration history, Auth/Storage linkage, ledger, authorization, schema exposure and data integrity. Do not overwrite a live target during a restore rehearsal. If plan/backup access or native dry-run is unavailable, record BLOCKED; never imply backup coverage or commit secrets. Keep the hosted project read-only until separate activation approval. See [CLT-APP-002](CLT-APP-002.md).

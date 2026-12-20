# CLT-DATA-016 — Storage Security

| Control | Value |
|---|---|
| Revision | 0.1 — 2026-12-20 |
| Authority | Genesis-004 isolated engineering candidate; founder and independent acceptance pending |
| Dependencies | CLT-019/012 |
| Implementation | [migration 04](../../../supabase/migrations/20261220010004_care_and_access.sql) |
| Classification | Public-safe; synthetic test records only |

## Purpose and scope

Define the storage security requirements and distinguish implemented local foundation from external activation and remaining work.

## Implemented foundation and decisions

Five native buckets: public product-media, private product-drafts, customer-evidence, supplier-documents and admin-documents. Allowed file types, size limits 5 MiB/10 MiB; no browser mutation grants/policies added. Customer-evidence read policy checks first path segment equals active user's ID; all other private buckets inaccessible through customer role.

## Requirements, risks and remediation

MIME declaration is not content validation. Trusted upload service must inspect content/magic bytes and malware scan, generate canonical owner path, strip metadata, approve promotion into public media, generate short-lived signed URLs as appropriate and enforce retention. Never put supplier docs in public bucket. HTTP signed URL and upload flows are not implemented.

## Acceptance criteria

Run SQL storage object metadata isolation tests; later test actual authenticated file download/upload and expiry over Storage API, including path traversal.

Runtime evidence: [transactional tests](../../../supabase/tests/transactional.sql), [storage tests](../../../supabase/tests/storage.sql), [concurrency harness](../../../scripts/test_concurrency.py), [CI workflow](../../../.github/workflows/database-validation.yml). Author tests and exact-head CI are distinct from independent acceptance.

## References

- [Supabase storage access control](https://supabase.com/docs/guides/storage/security/access-control) (accessed 2026-12-20).


## Revision history

- 2026-12-20: initial version under mandate Genesis-004; no hosted/production authority.

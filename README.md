# Cletran

Cletran is a proposed African consumer technology commerce institution. Its purpose is to make dependable technology easier to discover, purchase, use and maintain, through authentic supply, evidence-led compatibility and accountable service.

## Direction

Begin as a carefully curated, accessories-first merchant, validate quality, contribution and cash, then evolve retail, distribution, corporate procurement, care, proprietary products, intelligence and logistics as capabilities of one institution. Mobile, Power, Audio, Computing, Smart, Gaming, Creator, Connect and Essentials form one taxonomy. No category, supplier, product, site or service is operational merely because it is described here.

## Architecture

A proposed modular Next.js/TypeScript surface with a single PostgreSQL/Supabase authority, one catalogue and stock ledger, verified payments and audited role boundaries. Adopt a stack only after architecture and commercial review; no production deployment exists; this branch adds a scoped local application candidate. Production hosting must be commercially permitted. Reproducible local/CI tests and security review are required for future software.

## Institutional knowledge system

| Document | Authority |
|---|---|
| CLT-001 | [Institutional Charter](docs/institution/CLT-001.md) |
| CLT-002 | [Corporate Architecture](docs/institution/CLT-002.md) |
| CLT-003 | [Global Competitive Intelligence](docs/intelligence/CLT-003.md) |
| CLT-004 | [African Market Intelligence](docs/intelligence/CLT-004.md) |
| CLT-005 | [Commercial Architecture](docs/commercial/CLT-005.md) |
| CLT-006 | [Product and Catalogue Architecture](docs/products/CLT-006.md) |
| CLT-007 | [Procurement and Supplier Framework](docs/procurement/CLT-007.md) |
| CLT-008 | [Financial Architecture](docs/finance/CLT-008.md) |
| CLT-009 | [Brand Architecture](docs/brand/CLT-009.md) |
| CLT-010 | [Customer Experience Architecture](docs/experience/CLT-010.md) |
| CLT-011 | [Digital Platform Architecture](docs/architecture/CLT-011.md) |
| CLT-012 | [Engineering Standards](docs/engineering/CLT-012.md) |
| CLT-013 | [Canonical Commerce Data Architecture](docs/architecture/CLT-013.md) |
| CLT-014 | [Operational Architecture](docs/operations/CLT-014.md) |
| CLT-015 | [Cletran Trust Standard](docs/institution/CLT-015.md) |
| CLT-016 | [Compatibility Intelligence Engine](docs/products/CLT-016.md) |
| CLT-017 | [Market Entry Strategy](docs/strategy/CLT-017.md) |
| CLT-018 | [Proprietary Product Roadmap](docs/products/CLT-018.md) |
| CLT-019 | [Security and Risk Architecture](docs/security/CLT-019.md) |
| CLT-020 | [Institutional Governance](docs/governance/CLT-020.md) |
| CLT-021 | [Master Execution Roadmap](docs/roadmap/CLT-021.md) |
| CLT-022 | [Architecture Decision Register](docs/decisions/CLT-022.md) |
| CLT-023 | [Institutional Acceptance Framework](docs/governance/CLT-023.md) |

Additional: [competitive evidence](docs/intelligence/competitive-evidence.md), [repository baseline and work packages](docs/governance/baseline-and-work-packages.md). The detailed commercial annex, ranked product models, supplier assessments and financial planning are restricted to the founder's private Library by explicit choice; no private pricing/terms or customer records here. The original two Genesis research files are retained as historical evidence. Supersessions are tracked in CLT-022.

## Development and governance

The institutional foundation has an isolated Genesis-004 database engineering candidate and a reversible local Next.js application. It is not a live storefront. Read [AGENTS.md](AGENTS.md), [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Start from the verified default branch and a scoped, isolated working branch; review decisions before changes. Run `python3 scripts/validate_foundation.py` to check document structure, local links and public scope. The institutional document check needs no hosted database. Local database runtime additionally requires Docker, PostgreSQL client and the pinned Supabase CLI. A draft PR is a review candidate; independent acceptance and explicit founder merge authorization required.

Current stage: G03 architecture candidate remains unaccepted; G04 engineering is scoped to an isolated, reversible local candidate. G05 independent validation and G06 market launch remain blocked. [Governance](docs/governance/CLT-020.md) and [acceptance](docs/governance/CLT-023.md) control stage transitions. Report security concerns privately to the maintainer; do not post exploit details, keys or private records in public issues. No new license or legal ownership claim is created by this candidate.

## Genesis-004 commerce data foundation

Branch is based directly on Genesis-002; Genesis-003 brand/design remains a separate unmerged sibling. No production deployment. No live providers. For local commands and evidence, see [local database runbook](docs/architecture/data/local-database-runbook.md).

| Document | Scope |
|---|---|
| CLT-DATA-001 | [Database Architecture](docs/architecture/data/CLT-DATA-001.md) |
| CLT-DATA-002 | [Domain Ownership and Schema Boundaries](docs/architecture/data/CLT-DATA-002.md) |
| CLT-DATA-003 | [Identity and Authorization](docs/architecture/data/CLT-DATA-003.md) |
| CLT-DATA-004 | [Catalogue Architecture](docs/architecture/data/CLT-DATA-004.md) |
| CLT-DATA-005 | [Compatibility Intelligence](docs/architecture/data/CLT-DATA-005.md) |
| CLT-DATA-006 | [Pricing and Commercial Authority](docs/architecture/data/CLT-DATA-006.md) |
| CLT-DATA-007 | [Procurement Infrastructure](docs/architecture/data/CLT-DATA-007.md) |
| CLT-DATA-008 | [Inventory Ledger](docs/architecture/data/CLT-DATA-008.md) |
| CLT-DATA-009 | [Commerce Transaction Architecture](docs/architecture/data/CLT-DATA-009.md) |
| CLT-DATA-010 | [Payment Infrastructure](docs/architecture/data/CLT-DATA-010.md) |
| CLT-DATA-011 | [Financial Reconciliation](docs/architecture/data/CLT-DATA-011.md) |
| CLT-DATA-012 | [Fulfillment Architecture](docs/architecture/data/CLT-DATA-012.md) |
| CLT-DATA-013 | [Returns and Refunds](docs/architecture/data/CLT-DATA-013.md) |
| CLT-DATA-014 | [Ownership and Warranty](docs/architecture/data/CLT-DATA-014.md) |
| CLT-DATA-015 | [Business Account Infrastructure](docs/architecture/data/CLT-DATA-015.md) |
| CLT-DATA-016 | [Storage Security](docs/architecture/data/CLT-DATA-016.md) |
| CLT-DATA-017 | [Audit and Governance](docs/architecture/data/CLT-DATA-017.md) |
| CLT-DATA-018 | [Privacy and Data Protection](docs/architecture/data/CLT-DATA-018.md) |
| CLT-DATA-019 | [Migration Governance](docs/architecture/data/CLT-DATA-019.md) |
| CLT-DATA-020 | [Database Performance](docs/architecture/data/CLT-DATA-020.md) |
| CLT-DATA-021 | [Infrastructure Recovery](docs/architecture/data/CLT-DATA-021.md) |
| CLT-DATA-022 | [Integration Contracts](docs/architecture/data/CLT-DATA-022.md) |
| CLT-DATA-023 | [Database Acceptance Register](docs/architecture/data/CLT-DATA-023.md) |

## Local commerce application integration

[CLT-APP-001](docs/architecture/application/CLT-APP-001.md) describes the application dependency and transport boundaries. Follow the [local application runbook](docs/architecture/application/local-application-runbook.md) for local setup and testing. Native database and browser acceptance are separate CI gates. Hosted development is read-only; production changes and merges require separate authorization.

Security remediation candidate: [CLT-APP-002](docs/architecture/application/CLT-APP-002.md) defines live-session private reads, database-enforced default read-only activation, narrow draft migration ACLs and isolated reconciliation. No hosted activation, backup acceptance or merge is implied.

Progressive local commerce and recovery candidate: [CLT-APP-003](docs/architecture/application/CLT-APP-003.md) records Genesis-005E–005I scoped recovery rehearsal, paginated discovery, device evidence, itemized order records and warranty ownership. Hosted preflight gates are not waived.

Advanced isolated commerce candidate: [CLT-APP-004](docs/architecture/application/CLT-APP-004.md) describes the isolated Genesis-005J–005AC continuation: evidence-led comparison, care, identity governance, procurement, synthetic catalogue, warehouse access, fulfillment and organization quote drafts. Eleven ordered migration candidates remain isolated from the hosted project.

Commercial launch readiness candidate: [CLT-APP-005](docs/architecture/application/CLT-APP-005.md) adds fail-closed synthetic catalogue review diagnostics and maker/checker control visibility for 005AD. Actual source, media, compatibility and commercial evidence gates remain outstanding; publication is locked.

Integrated launch-readiness engineering candidate: [CLT-APP-006](docs/architecture/application/CLT-APP-006.md) adds private synthetic source/media/compatibility version registers, independent revocation, bounded catalogue compatibility batching and settlement investigation assessment without financial resolution. [Repository completion register](docs/governance/repository-completion-register.md) tracks remaining gates across all surfaces. Twelve ordered migrations are isolated candidates; actual source authenticity, file rights, product publication, financial activation and production release remain blocked.

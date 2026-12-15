# Remediation 12: Privacy policy, data rights, retention and location data

Controls: LEG-07.1 to LEG-07.11 | Skill: `.agents/skills/privacy-program/SKILL.md`

Goal: the data inventory, the privacy policy, the vendor list and the code agree; users can export and delete their data; retention is enforced; location and monitoring data are handled with purpose limits.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/12-privacy-program-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Build `docs/privacy/data-inventory.md` from schemas, migrations, logs, caches, analytics and provider calls: category, fields, purpose, legal basis, storage, retention, processors, transfers, access roles.
2. List processors from `docs/third-parties.md` (create it with `02-third-party-assets` if missing) and compare with the current privacy policy text and page.
3. Check rights features: export (machine readable), delete account, rectification channel, objection and blocking channel, request log, identity verification, response SLA.
4. Check deletion depth: database rows, object storage, caches, search indexes, queues, logs, backups (documented window).
5. Check retention jobs: tracking points, sessions, share links, logs, inactive accounts, free-tier history.
6. Location and monitoring: where GPS or worker data is collected; indicator shown; stops at session end; retention; who can see it; whether employees or drivers receive notice.
7. Check breach readiness: `docs/incident-response.md` exists with notification triggers.

## Step 2: Fix

1. Correct the privacy policy to match reality (draft text for counsel; do not invent processing that does not exist). Include controller identity, contact, purposes, bases, recipients, transfers, retention, rights, cookies link and an update log.
2. Implement export and delete endpoints with a `DeleteAccountJob` that fans out to storage, caches, indexes and third-party deletions, and records completion.
3. Implement retention commands per dataset with periods in configuration and tests using fixture timestamps. For tracking: purge points after the configured period and expire share codes automatically.
4. Minimize: remove unnecessary fields and precise data that is not needed.
5. Location: visible in-app indicator while tracking, explicit start and stop, purpose notice before the first start, no collection outside the active session.
6. Add a rights-request log table and a documented response procedure.
7. Create or update `docs/incident-response.md` (see `20-monitoring-backups-incident`).

## Step 3: Verify

- Export for a test user contains every inventory category; delete leaves no rows, objects or cache keys (test asserts it).
- Retention test advances the clock and asserts purge.
- Every processor in the vendor list appears in the policy.

## Human actions required

- Counsel reviews the policy against Chile Ley 21.719 (in force 2026-12-01 unless the postponement bill passes), LGPD, GDPR and other target laws.
- Sign DPAs with each processor; appoint a privacy contact or officer where required.
- Labor counsel reviews driver and employee monitoring notices.

## Done when

Policy, inventory, vendors and code are consistent, and rights and retention are implemented and tested.

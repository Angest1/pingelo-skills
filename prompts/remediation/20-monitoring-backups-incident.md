# Remediation 20: Monitoring, backups and incident response

Controls: OPS-02.1 to OPS-02.10 | Skill: `.agents/skills/monitoring-incident/SKILL.md`

Goal: the team learns about failures and attacks quickly, can restore data, and has a rehearsed incident and breach-notification procedure.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/20-monitoring-backups-incident-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Inventory what exists: uptime checks, error tracking, metrics, alert rules and their recipients, status page, health endpoints.
2. Inventory backups: what is backed up (databases, object storage, configuration), schedule, encryption, destination (off-host and off-provider?), retention, last successful run, last restore test.
3. Check `docs/incident-response.md`: severities, roles, contacts, containment steps, key rotation checklist, communication templates, regulator and user notification triggers, breach register.
4. Check kill switches: revoke all sessions, rotate keys, feature flags, maintenance mode with 503 and `Retry-After`.
5. Check error tracker configuration for PII capture and replay.
6. Check certificate and domain expiry monitoring.
7. Check provider quota monitoring (geocoding, email, payments) and cost alarms.

## Step 2: Fix

1. Add external uptime and synthetic checks for login, checkout and the main API; certificate and domain expiry alerts.
2. Configure alerts: 5xx rate, p95 latency, queue depth, DB connections, disk and memory, rate-limit and auth-failure spikes, webhook failures, provider quota burn. Route to a channel a human reads.
3. Error tracker: scrubbing, release tagging, replay off, source maps uploaded privately.
4. Reduce public health endpoints; move detail to internal-only routes.
5. Automate encrypted off-host backups for databases and object storage; script a restore into a scratch environment and record RPO and RTO; schedule a quarterly drill.
6. Write or update `docs/incident-response.md` and a breach register template; include notification triggers for Chile (Ley 21.719 once in force), GDPR (72 hours) and payment-provider obligations.
7. Implement the kill switches that are missing.

## Step 3: Verify

- Trigger a harmless synthetic failure; confirm the alert reaches a person.
- Restore drill: restore the latest backup into a scratch environment and run data checks; paste the log and timings.
- Runbook has named owners and working contact channels.

## Human actions required

- Choose and pay for the monitoring and backup destinations; assign the on-call owner; run the first drill with the team.

## Done when

Alerts reach a human, a restore has been proven, and the incident runbook exists and is assigned.

# Remediation 19: Logging, PII redaction and audit trail

Controls: SEC-09.1 to SEC-09.9 | Skill: `.agents/skills/logging-audit/SKILL.md`

Goal: useful structured logs without secrets or personal data, an append-only audit trail for security and billing events, bounded retention and rotation.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/19-logging-audit-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Inventory logging: framework logger config, `Log::`, `logger.`, `console.log`, `print_r`, `var_dump`, `dd(`, error handlers, queue failure handlers, proxy access logs, container log drivers.
2. Sample real log lines from login, failed validation, payment webhook and server error; look for passwords, tokens, cookies, `Authorization`, emails, phone numbers, coordinates, full bodies, tokens in URLs.
3. Check audit coverage against the control list: auth events, MFA, password and email changes, role changes, admin actions, billing events, share-link creation, exports, deletions.
4. Check where logs are stored, who can read them, whether `storage/logs` is web-accessible, rotation and disk limits, shipping off-host.
5. Check retention definitions and enforcement.

## Step 2: Fix

1. Structured JSON logging with request id, route, status, latency, pseudonymous user id and tenant id; no bodies by default.
2. Central redaction filter (Monolog processor, pino `redact`) with a configurable key list and masking for emails, phones and precise coordinates; add unit tests with fixtures.
3. Remove or gate debug logging of payloads; strip CR and LF from user-controlled values.
4. Add an `AuditLogger` service and an append-only `audit_logs` store (restricted database role or hash chain); log every event type in the control list.
5. Define retention per class (for example application 30 to 90 days, audit 1 to 2 years, recorded in `docs/privacy/data-inventory.md`) and add purge jobs; configure container log rotation (`max-size`, `max-file`).
6. Keep log directories out of the web root and out of git; ship to an off-host store if one exists.
7. Frontend error reporting: scrubbed, no replay (see `03-tracking-session-replay`).

## Step 3: Verify

- Redaction tests pass; sample log lines from the four scenarios contain no sensitive values.
- `UPDATE` and `DELETE` on the audit table fail as the app role.
- Retention test removes expired entries only.

## Human actions required

- Decide retention periods with the owner and counsel; provision the off-host log store.

## Done when

Logs are redacted and bounded, and audit events exist for every listed action.

# Remediation 04: Unsubscribe, suppression and email authentication

Controls: LEG-04.1 to LEG-04.9 | Skill: `.agents/skills/email-compliance/SKILL.md`

Goal: every marketing message has a working one-click opt-out, suppression is enforced in the sending pipeline, consent is recorded, and sender authentication is in place.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/04-email-unsubscribe-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh unsubscribe`. List every place that sends email, SMS or WhatsApp: mailables, notifications, queued jobs, cron jobs, provider SDK calls.
2. Classify each message: transactional (receipt, reset, security code) or marketing (newsletters, promotions, trial and upsell nudges, product announcements). When mixed, treat as marketing.
3. For marketing messages check: visible unsubscribe link, postal address, sender identity, `List-Unsubscribe` and `List-Unsubscribe-Post` headers, signed one-click endpoint, suppression table, consent record.
4. Check DNS: SPF, DKIM, DMARC for the sending domain (`dig TXT`), and provider configuration.

## Step 2: Fix

1. Create `email_suppressions` (email hash, reason, timestamp) and a consent table if missing.
2. Enforce suppression in one choke point of the mail pipeline (for Laravel a `MessageSending` listener that returns false for suppressed marketing mail; for Node a wrapper around the transport), so cron jobs and notifications cannot bypass it.
3. Add the unsubscribe endpoint: signed token, no login, GET shows confirmation, POST does one-click, idempotent, immediate effect, rate limited.
4. Add headers `List-Unsubscribe: <https-url>, <mailto:...>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click` to marketing mail; add link and postal address to the footer template.
5. Separate marketing and transactional templates and, if possible, sender subdomains or provider streams.
6. Marketing opt-in at sign-up and checkout: unchecked checkbox, stored with wording version.
7. Handle hard bounces and complaints from provider webhooks by suppressing automatically.
8. SMS and WhatsApp: opt-in record, STOP handling, quiet hours.

## Step 3: Verify

- Tests: suppressed address never reaches the transport; unsubscribe link works twice (idempotent); headers present.
- Send a real test to a Gmail account and inspect "show original"; confirm the unsubscribe control appears.
- Document DNS state in the report.

## Human actions required

- Publish or fix SPF, DKIM and DMARC records at the DNS provider; choose and document the postal address.

## Done when

No marketing message can be sent to a suppressed or non-consenting recipient, and every one carries working opt-out controls.

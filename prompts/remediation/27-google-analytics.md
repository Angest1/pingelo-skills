# Remediation 27: Google Analytics 4 and Tag Manager

Controls: ANA-01.1 to ANA-01.15 | Skill: `.agents/skills/google-analytics/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: Google Analytics runs only with valid consent, never receives personal data or secret URL parts, is configured with deliberate retention and sharing settings, and has one clean collector per environment.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/27-google-analytics-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide applicability: run `bash .agents/audit/scan.sh analytics`. If no Google tag exists and none is planned, report "not applicable" and stop.
2. Inventory collectors: `gtag.js`, Tag Manager containers, server-side tagging, SDKs in mobile builds, ids per environment. Ask the human to export the Tag Manager container (JSON) or list its tags, triggers and custom HTML tags, because code scans cannot see it.
3. Consent: how and when the Google tag loads; whether defaults for `analytics_storage`, `ad_storage`, `ad_user_data` and `ad_personalization` are set before the tag; whether rejecting really blocks it (clean browser, network panel).
4. Leaks: open a share link, a reset or invite link, an authenticated screen and a page with query parameters; inspect the reported page location and referrer. List every event with its parameters and user properties; mark any personal data (emails, names, phones, national ids, coordinates, free text).
5. Property settings (human-only; record what the human reports): retention, Google signals, ads personalization, data sharing, data processing terms, internal traffic rules, referral exclusions, cross-domain, linked products, user access and MFA.
6. Check duplicate collection (hard-coded tag plus container), legacy Universal Analytics code, staging traffic reaching production, `user_id` usage, authenticated-screen reporting.

## Step 2: Fix

1. Consent: set all four consent defaults to denied before any Google tag; load the Google tag only after opt-in (basic mode) unless counsel approved advanced mode; update on user choice and on withdrawal; honor the existing banner (see `03-tracking-session-replay`).
2. Sanitize reported location and referrer in one module: drop secret and personal query keys, template ids and tokens in paths; send page views manually so single-page route changes are covered.
3. Remove personal data from events, parameters and user properties; replace with non-identifying categories. If personal data was already sent, list it under Human actions (data deletion request in the property, incident entry).
4. Remove legacy code and ids, merge to a single collector, separate staging and development from the production property (distinct ids or no tag outside production).
5. Authenticated screens: do not report them or report only templated paths without account data, unless a documented purpose exists.
6. `user_id`: pseudonymous internal id only, only with consent, never for under-age or unknown-age users (see `01-age-gate`).
7. Create `docs/analytics-plan.md`: each event, parameters, purpose, owner; update the cookie policy (`_ga` family) and privacy policy vendor entry and `docs/third-parties.md`.
8. CSP: allow the tag by nonce or hash, load async; add the Google hosts to the policy explicitly.
9. Tag Manager governance: reduce publish rights, review custom HTML tags, annotate versions.

## Step 3: Verify

- Consent rejected: no Google requests (basic mode). Accepted: requests appear and carry consent state.
- Test URLs with tokens, ids and emails produce sanitized locations in the debug view; each planned event appears once with no personal parameters.
- Staging traffic does not appear in the production property.
- Re-run `scan.sh analytics`; paste before and after output.

## Human actions required

- In the property: set retention deliberately (2 months default, 14 months maximum for standard), switch off Google signals and unused data sharing, accept the data processing terms, add internal-traffic and referral-exclusion rules, enable URL query-parameter redaction as a second layer, review users and enable MFA.
- If personal data was collected: submit a data deletion request for the affected data and document the incident.
- Counsel reviews the cookie and privacy text for Google vendors and transfers.

## Done when

No Google tag fires without consent, no personal or secret data is reported, there is one collector per environment, and the analytics plan, cookie policy and vendor list match the code.

# Remediation 03: Session replay, trackers and consent

Controls: LEG-03.1 to LEG-03.9 | Skill: `.agents/skills/tracking-consent/SKILL.md`

Goal: no session replay, no tracker firing before consent, a compliant cookie banner and consent record, Global Privacy Control honored, error tracking scrubbed.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/03-tracking-session-replay-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh replay` and `bash .agents/audit/scan.sh trackers`.
2. Inspect tag manager containers, Sentry or Datadog init options (replay sample rates, `sendDefaultPii`), live chat widgets, A/B testing tools, push SDKs and mobile SDKs (Firebase, ads).
3. Open the app in a clean browser profile, reject all, and list network requests and storage keys. Anything non-essential that fires is a finding.
4. Review the existing banner: Reject as prominent as Accept? Pre-ticked boxes? Cookie wall? Consent stored (version, timestamp, choices)? Withdrawal link in the footer? GPC handled?
5. Build `docs/cookies.md`: name, purpose, duration, party, category.

## Step 2: Fix

1. Remove session replay and heatmap tools entirely (code, env vars, dependencies, tag manager tags). If the owner insists on keeping one, it needs opt-in consent, full input masking and a DPA; document that decision as accepted risk.
2. Error tracking: replay off, `sendDefaultPii` off, `beforeSend` scrubbing emails, tokens, coordinates and request bodies.
3. Gate analytics and marketing scripts behind consent (swap `type="text/plain"` scripts on opt-in, or load dynamically after consent). Prefer a cookieless first-party analytics tool.
4. Chat widgets: show a recording notice first or gate by consent.
5. Banner: equal Accept and Reject, granular categories, no pre-ticked, no cookie wall, persistent re-open link; store consent with banner version and timestamp; re-prompt after 12 months or on policy change.
6. Honor GPC (`Sec-GPC: 1` and `navigator.globalPrivacyControl`) by defaulting non-essential categories to off.
7. Mobile: initialize analytics, crash and ads SDKs only after consent where required, using the consent platform for the ad network.
8. Sync the cookie policy page with `docs/cookies.md`.

## Step 3: Verify

- Scanner shows no replay libraries; production bundle grep for `rrweb|hotjar|clarity|fullstory|logrocket|smartlook` is empty.
- Playwright test with consent rejected: zero requests to non-essential hosts and no non-essential storage keys.
- GPC header test changes the defaults.

## Human actions required

- Counsel reviews the cookie policy and banner wording; update privacy policy vendor list.

## Done when

With consent rejected or absent, nothing but strictly necessary requests and storage occur.

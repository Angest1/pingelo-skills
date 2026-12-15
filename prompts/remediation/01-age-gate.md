# Remediation 01: Age gate and minor protection

Controls: LEG-01.1 to LEG-01.9 | Skill: `.agents/skills/age-gate/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: make sure no personal data is collected from users below the minimum age, and that sign-up, OAuth, mobile onboarding and ad SDKs behave consistently with that.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/01-age-gate-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Decide applicability: public sign-up, social login, a game or app, ads, or a plausible audience under 18? If the product is strictly B2B, still check that Terms require 18+ and record acceptance.
2. Run `bash .agents/audit/scan.sh agegate` and list every account-creation path: web form, OAuth callback, invitation links, admin-created users, mobile onboarding, API registration.
3. For each path record: is there a neutral age screen before other personal data? Is it enforced on the server? Is the date of birth stored? Is there a retry block? Is the threshold visible to the user?
4. Android or games: list ad and analytics SDKs and whether child-directed or under-age flags are set.

## Step 2: Fix

1. Add a single config value `min_age` (default 14; covers COPPA 13 and Chile 14) and a shared `AgePolicy` helper used by every path.
2. Add a neutral age screen (date of birth or year, no pre-selected value, no threshold hint) before collecting anything else. Enforce on the server.
3. Under-threshold: reject, delete partial data, set a short retry block (httpOnly cookie plus salted hash of the email in a small table).
4. Store only `age_verified_at` and `age_gate_version`; drop stored birth dates unless a feature needs them.
5. OAuth: after the callback, new accounts must pass the age screen before the session is activated.
6. Terms: unchecked age-representation checkbox with a recorded acceptance (see `13-legal-pages-clickwrap`).
7. Ads and analytics: wire flags from `AgePolicy`; no personalized ads or behavioral tracking for under-age or unknown-age users.
8. Add an "actual knowledge" admin or support action: delete account and data when a user is found to be a minor.

## Step 3: Verify

- Tests: under-threshold sign-up fails and creates no user row; OAuth new user is redirected to the age screen; retry block works; adult path unchanged.
- Re-run `scan.sh agegate`; paste before and after output into the report.

## Human actions required

- Counsel confirms thresholds per target market.
- Update store target-audience and ads declarations to match.

## Done when

Every account-creation path passes through the same age policy, tests pass, and the report lists residual risks.

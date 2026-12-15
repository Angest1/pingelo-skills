# Remediation 34: Meta platform integration (apps, tokens, webhooks, permissions, SDKs)

Controls: MET-01.1 to MET-01.16 | Skill: `.agents/skills/meta-platform/SKILL.md` (read it first if present; otherwise follow this prompt) | Tool: `.agents/audit/scan.sh meta`

Goal: every Meta integration in the project uses server-side secrets, verified and idempotent webhooks, least-privilege permissions, a pinned Graph API version, consent-gated SDKs, data deletion callbacks and a policy register.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/34-meta-platform-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide applicability: run `bash .agents/audit/scan.sh meta`. If no Meta code exists and none is planned, report "not applicable" and stop.
2. Inventory: Meta apps (ids per environment, mode, owners), products used (Graph API, WhatsApp, Facebook Login, Pixel, Conversions API), permissions requested, webhook subscriptions and callback URLs, Graph API versions in code, SDKs and scripts loaded by the frontend.
3. Secrets: where the app secret, system-user tokens, page or user tokens and verify tokens live; whether any reaches client bundles, mobile apps, logs or the repository (`scan.sh secrets`, `scan.sh meta`).
4. Webhooks: read the handshake and POST handlers: raw-body signature check, constant-time comparison, acknowledge-then-process, deduplication by event id, batch and size limits, rate limit and CSRF exclusion.
5. Consent and privacy: is the Facebook SDK, Pixel or Conversions API gated by consent (see `03-tracking-session-replay`)? Are identifiers hashed and normalized? Is `event_id` used for deduplication?
6. Data deletion and deauthorization callbacks, privacy policy and terms URLs in the app settings.
7. Policy register, alerts mailbox and recovery plan; tests and fixtures (signed webhook samples, duplicates).

## Step 2: Report

Write `.agents/remediation-reports/34-meta-platform-<YYYY-MM-DD>.md` with a table per control (ID, status, evidence or reason) and the planned changes by severity.

## Step 3: Fix

1. Move every secret and token server-side and into the secret store; delete leaked values from code and plan rotation (`08-secrets-scan`, `09-env-exposure`).
2. Implement or repair the webhook handshake (random verify token separate from the app secret) and POST verification over the raw body with constant-time comparison; reject before any side effect.
3. Acknowledge with 200, process asynchronously, deduplicate by event id with a unique constraint, handle batches and unknown event types, add a route-level rate limit and body cap, exclude the route from CSRF and cookie auth.
4. Pin the Graph API version in one configuration constant; remove unversioned calls; record the retirement date and schedule the upgrade.
5. Classify API errors, add backoff with jitter, log `fbtrace_id`, never retry non-idempotent calls blindly.
6. Add the Data Deletion and Deauthorize callbacks with `signed_request` verification and a status URL; make sure deletion covers stored tokens, messages and derived data.
7. Gate SDK, Pixel and Conversions API on consent; hash and normalize identifiers; add `event_id` deduplication.
8. Remove unofficial WhatsApp or Facebook automation libraries.
9. Add the policy register (`docs/meta/policies.md`), the tests (bad signature, duplicate, batch, out-of-order) and redact tokens, secrets and phone numbers in logs.
10. Record how the project implements this in a project skill (`.agents/skills/meta/SKILL.md` from `.agents/templates/project-skill.md`, `extends: meta-platform`) with the control coverage table (see `30-reconcile-overlays`).

## Step 4: Verify

- Tests pass: wrong signature returns 401, duplicates have one effect, a 1,000-entry batch is handled.
- `scan.sh meta` and `scan.sh secrets` show no HIGH findings in the changed files.
- Paste before and after scanner output into the report.

## Human actions required

- In the App Dashboard: two or more admins with two-factor authentication, Business Verification, App Review submissions with demos, permissions trimmed to what is used, webhook subscriptions and callback URLs set, data deletion URL and privacy policy URL set, alerts mailbox, separate apps per environment.
- Rotate any token or secret that was exposed.
- Assign an owner for the quarterly policy review.

## Done when

No Meta secret is exposed, webhooks are signed, idempotent and rate limited, the API version is pinned, SDKs wait for consent, deletion callbacks work and the policy register has an owner.

# Remediation 07: Rate limiting on all endpoints (auth: 5 attempts per 15 minutes)

Controls: SEC-02.1 to SEC-02.11 | Skill: `.agents/skills/rate-limiting/SKILL.md`

Goal: every endpoint has a limiter by default, authentication routes allow at most 5 attempts per 15 minutes, client IPs are determined correctly behind the proxy, and tests prove it.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/07-rate-limiting-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Produce the route list (Laravel `php artisan route:list --json`; Next.js scan of `app/**/route.ts`, `pages/api`, `middleware`; Express router dump). Run `bash .agents/audit/scan.sh ratelimit`.
2. Map each route to its current limiter: none, global, per-route. List unprotected routes.
3. Identify auth-sensitive routes: login, register, forgot and reset password, email verification and resend, OTP or email 2FA verify, magic link, OAuth callback, share-code or session-join endpoints, webhook endpoints, expensive operations (optimization, geocoding, exports, email or SMS send).
4. Determine the limiter store (memory, Redis, database) and the number of app replicas. In-memory with several replicas is a finding.
5. Determine how the client IP is derived behind Traefik or a CDN: trusted proxy settings, `X-Forwarded-For` handling. Verify with a request from outside whether the app sees the real IP.

## Step 2: Fix

1. Add a default limiter applied globally (baseline suggestion: 120 requests per minute per IP for web, 60 per minute per token for APIs; tune per product) with static assets excluded.
2. Auth routes: 5 attempts per 15 minutes keyed by IP plus normalized identifier, plus a wider backstop per identifier alone and per IP alone. Verification codes: single use, 10 minutes or less, locked after 5 failures. Resend endpoints: 3 per hour.
3. Responses: 429 with `Retry-After`; identical messages for existing and unknown accounts; log hits without PII.
4. Use an atomic shared store (Redis). Auth limiter fails closed if the store is down.
5. Fix client IP trust: configure trusted proxies to the real proxy network only; never trust raw forwarded headers from the internet.
6. Expensive endpoints: tiered quotas per plan and tenant with burst (for example per-hour caps on free tier, monthly quota on paid); cache hits do not consume quota if the product says so.
7. Add edge middlewares in the proxy configuration (rate, in-flight and body-size caps) as the first layer.
8. Streaming endpoints: cap concurrent connections per user and tenant.
9. Sign-up abuse: per-IP limits and an escalation path.

## Step 3: Verify

- Automated tests: the 6th login attempt in 15 minutes returns 429; the identifier backstop works from a second IP; forged `X-Forwarded-For` does not create a new bucket.
- Random unlisted route is limited by the default.
- Report lists every route with its tier.

## Human actions required

- Provision Redis if absent; confirm the proxy network CIDR for trusted proxies.

## Done when

No route lacks a limiter, auth routes meet the 5-per-15-minutes rule, and tests pass.

# Remediation 15: Authentication, JWT and sessions

Controls: SEC-04.1 to SEC-04.13 | Skill: `.agents/skills/auth-hardening/SKILL.md`

Goal: passwords, tokens, sessions, MFA codes, OAuth, recovery and share links meet the baseline, and authorization is enforced server-side.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/15-auth-session-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Read: login, registration, password reset, email verification, OAuth callback, MFA or email-code flow, token issuing and verification, refresh, logout, session configuration, role and policy definitions, admin routes, share-link or short-code endpoints.
2. Check each control in the skill's table; record pass or fail with `file:line`.
3. Search: `rg -n "localStorage.*(token|jwt)|alg.*none|verify.*false|HS256|expiresIn|jwt\.sign|Hash::make|bcrypt|md5|sha1\(" .`
4. Authorization: list admin and role-gated routes; check each has a server-side guard; check object-level authorization on resources reachable by id.
5. Entitlements: where paid features are gated; confirm server enforcement.
6. Share codes and links: entropy, expiry, attempt limits, revocation, scope.
7. Admin data access: confirm any rule that admins must not read tenant application data is actually enforced.

## Step 2: Fix

1. Passwords: Argon2id or bcrypt cost 12 or more, 12-character minimum, breached-password check, no truncation, never logged.
2. Tokens: pin algorithms, validate `iss`, `aud`, `exp`, `nbf`; access lifetime 15 minutes or less; rotating refresh tokens stored hashed with reuse detection; revocation path.
3. Browser storage: tokens in `HttpOnly; Secure; SameSite` cookies; CSRF protection for cookie-authenticated writes; remove tokens from localStorage.
4. Uniform responses and timing for login, register and reset.
5. Email or MFA codes: CSPRNG, hashed, single use, 10-minute expiry, attempt cap; mandatory MFA for admin roles.
6. Google OAuth: `state` and PKCE, validate `id_token` claims and `email_verified`, exact redirect URIs, link only verified emails.
7. Reset and verification tokens: 128 bits or more, hashed, single use, 60 minutes or less, sessions invalidated on use.
8. Session rotation on login and privilege change, idle and absolute timeouts, sign out everywhere.
9. Short codes and share links: sufficient entropy or tight attempt limits, short expiry, revocation, single-resource scope.
10. Add policy or guard tests (401, 403, cross-tenant 404) for each protected route group.
11. Security notification emails for new sign-ins, password and MFA changes.

## Step 3: Verify

- Tests: tampered, expired, wrong-audience and `alg: none` tokens fail; refresh reuse revokes the family; reset token is single use; non-admin gets 403 on all admin routes.
- Brute-force simulation hits the limiter (see `07-rate-limiting`).

## Human actions required

- Rotate JWT signing keys after changing algorithm or storage; confirm OAuth client settings in the Google console.

## Done when

Every control row is pass or has an accepted risk, and the authorization test matrix passes.

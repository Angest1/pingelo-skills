# Remediation 14: Security headers, CORS, cookies, TLS and source maps

Controls: SEC-05.1 to SEC-05.11 | Skill: `.agents/skills/web-hardening/SKILL.md`

Goal: browser-enforced protections are configured correctly and verified from outside; production serves no source maps; errors are generic.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/14-web-hardening-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Locate where headers are set: framework config, middleware, reverse proxy (Traefik), CDN. Note conflicts or overrides.
2. If a live URL is available: `bash .agents/audit/scan.sh headers https://<domain>`; also compare with an external grader as a second opinion.
3. Run `bash .agents/audit/scan.sh sourcemaps` and request map URLs on the live site.
4. Review CORS configuration: origin allowlist, credentials, wildcard, reflected origin, allowed headers and methods. Test with `Origin: https://evil.example`.
5. Review cookies: `Secure`, `HttpOnly`, `SameSite`, prefix, scope, lifetimes.
6. Review TLS: redirect from HTTP, HSTS, certificate renewal, minimum version, CAA record.
7. Review debug flags and error pages in production mode; response caching directives for authenticated responses.
8. List third-party origins needed in CSP (after `02-third-party-assets`, ideally none).

## Step 2: Fix

1. Set the baseline headers at one layer (preferably the proxy, with the app as fallback): HSTS, CSP (nonces or hashes; `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`), `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP; remove `Server` and `X-Powered-By` version disclosure.
2. Start CSP in report-only if the app is large; fix violations; then enforce.
3. CORS: explicit allowlist from environment, no wildcard with credentials, no reflection, `Vary: Origin`.
4. Cookies: add missing flags; prefer `__Host-` for session cookies.
5. Source maps: disable in production builds (Next `productionBrowserSourceMaps: false`, Vite `build.sourcemap: false`, no webpack `devtool`); remove existing `.map` files from deployed output; upload maps privately to the error tracker if needed.
6. Debug off in production; branded generic error pages; `Cache-Control: no-store` on authenticated responses.
7. Add SRI to any remaining third-party scripts.

## Step 3: Verify

- Scanner and external grader show the baseline headers; hostile Origin gets no allow header.
- `curl -I` for a known `*.js.map` URL returns 404; no `sourceMappingURL` in served JS.
- Forced error shows the generic page; application still works with CSP enforced (smoke test the main flows).

## Human actions required

- DNS: CAA, SPF, DKIM, DMARC records; registrar MFA and domain lock.

## Done when

Headers, CORS, cookies and source-map checks pass from outside the network.

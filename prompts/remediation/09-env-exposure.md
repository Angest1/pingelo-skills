# Remediation 09: Move sensitive data to environment variables; nothing exposed in frontend or git

Controls: SEC-01.3 to SEC-01.8, SEC-01.12 | Skill: `.agents/skills/secrets-hygiene/SKILL.md`

Goal: all sensitive configuration comes from the environment or a secret store, nothing sensitive is tracked in git, shipped in frontend bundles, baked into images or visible through debug endpoints.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/09-env-exposure-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh envleak` and `bash .agents/audit/scan.sh secrets`.
2. Inventory configuration: every `process.env`, `import.meta.env`, `env()`, `getenv`, `System.getenv`, compose `environment`, Dockerfile `ENV` and `ARG`.
3. Frontend exposure: list variables with `NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`, `EXPO_PUBLIC_` prefixes; each must be a deliberately public value (publishable or restricted keys). Inspect built bundles for secret-like strings.
4. Check git: tracked `.env*` files, `.gitignore` and `.dockerignore` coverage, secrets in `docker-compose.yml`.
5. Laravel: `env()` usage outside `config/`, `APP_DEBUG`, `APP_KEY` handling, `.env` outside web root.
6. Debug exposure: endpoints or pages printing configuration (`phpinfo`, env dumps, verbose error pages).
7. Public tokens used from the browser (maps, geocoding): are they restricted by domain or referrer and quota?

## Step 2: Fix

1. Create or update `.env.example` with every variable, placeholders only, one-line purpose each.
2. Ensure `.env`, `.env.*` (except example) are in `.gitignore` and `.dockerignore`; untrack leaked files with `git rm --cached`.
3. Boot-time validation that fails fast on missing or placeholder secrets (Zod schema for Node; a service provider assertion for Laravel).
4. Move any call that needs a secret behind a server route; frontends call your API.
5. Laravel: replace `env()` outside config with `config()`; production uses `config:cache`, `APP_DEBUG=false`.
6. Docker: remove secrets from `ENV`, `ARG` and copied files; use an out-of-repo `env_file` with restrictive permissions or Docker secrets; add a multi-stage build so build-time secrets never reach the final image.
7. Android: remove keys from `BuildConfig`, resources and assets; backend issues short-lived tokens; signing material outside git.
8. Remove debug endpoints and ensure error pages are generic.

## Step 3: Verify

- `scan.sh envleak` clean; production build grep for secret patterns clean.
- Fresh clone plus `.env.example` copy boots in development; production boot fails with a clear message if a secret is missing.
- `docker history` shows no secrets.

## Human actions required

- Set real values in the deployment secret store; rotate anything previously committed (see `08-secrets-scan`).
- Restrict public map or geocoding tokens by domain and quota in the provider dashboard.

## Done when

The repository, bundles and images contain no secrets, and configuration is validated at boot.

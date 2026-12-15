# Remediation 08: Scan for hardcoded secrets (tree and history)

Controls: SEC-01.1, SEC-01.2, SEC-01.9, SEC-01.10, SEC-01.11 | Skill: `.agents/skills/secrets-hygiene/SKILL.md`

Goal: find every hardcoded API key, token, password or private key in code, configuration, history and built artifacts; list what must be rotated; remove it safely.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/08-secrets-scan-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh secrets --history`. If available also run `gitleaks detect --redact` or `trufflehog git file://. --only-verified`.
2. Search by file type too: `.env*`, `docker-compose*.yml`, `Dockerfile*`, CI workflows, `*.properties`, `google-services.json`, `settings.py`, `appsettings*.json`, `config/*.php`, Android `strings.xml`, `BuildConfig` fields, test fixtures, Postman collections, SQL dumps, notebooks, README snippets.
3. Check built output and artifacts: `.next/static`, `dist`, `build`, Docker image history (`docker history --no-trunc`), unpacked APK strings.
4. For each finding record: provider, kind, location, whether it is in history only, whether it appears real (format valid) or a placeholder, and the rotation action.
5. Mark every real or possibly real credential as COMPROMISED in the report.

## Step 2: Fix

1. Do not delete first. Produce the rotation list in the report, in order of blast radius (database, payment provider, email provider, cloud keys, OAuth secrets, JWT or app keys).
2. Replace each hardcoded value with a configuration read from environment (see `09-env-exposure`); add the variable to `.env.example` with a placeholder.
3. Remove files that should never be tracked (`git rm --cached`), update `.gitignore` and `.dockerignore`.
4. Add prevention: pre-commit hook and a CI job with gitleaks (or the scanner script as a fallback), and enable push protection on the git host (human).
5. If history cleanup is requested by the owner, prepare the `git filter-repo` command and a team-coordination note, but do not run destructive history rewrites yourself.

## Step 3: Verify

- Re-run the scanners: zero findings, or only entries in a reviewed allowlist file.
- The application boots using the new environment variables.

## Human actions required

- Rotate or revoke every credential marked COMPROMISED at its provider, then update production secrets. Rotation is the actual fix; removal from code is not.
- Enable secret scanning and push protection on the repository host.

## Done when

No credential remains in the working tree, prevention checks are in place, and the rotation checklist is complete or assigned.

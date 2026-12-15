# Remediation 25: Dependencies, CI and image supply chain

Controls: SEC-12.1 to SEC-12.10 | Skills: `.agents/skills/supply-chain-hygiene/SKILL.md`, `.agents/skills/dependency-audit/SKILL.md`

Goal: reproducible installs, known vulnerabilities blocked, slower trust for fresh package versions, pinned CI, scanned images and a license check.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/25-supply-chain-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Detect package managers and lockfiles (pnpm, npm, composer, Gradle, cargo, pip). Check lockfiles are committed and CI uses frozen installs.
2. Run audits: `pnpm audit --prod`, `composer audit`, `osv-scanner` or Gradle dependency check where available. Record Critical and High findings with the fix version.
3. List direct dependencies not used anywhere (unused), abandoned, or typosquat-like names.
4. Inspect CI workflows: actions pinned by full SHA? Least-privilege `permissions`? Secrets exposed to pull-request builds from forks? Install scripts allowed?
5. Inspect Dockerfiles for base image pinning and image scanning in CI.
6. Run or plan a license listing (see `06-dmca-ip-licenses`).
7. Check for runtime CDN scripts without SRI (see `02-third-party-assets`).

## Step 2: Fix

1. Ensure frozen-lockfile installs in CI (`pnpm install --frozen-lockfile`, `npm ci`, `composer install --no-dev --prefer-dist`).
2. Upgrade vulnerable packages with the smallest compatible version bumps; run the test suite after each group; list any that cannot be upgraded with a mitigation note.
3. Add automated updates (Dependabot or Renovate) with grouped minor and patch updates and a minimum release age of 7 to 14 days where the tool supports it; for pnpm use its release-age setting if the installed version has it.
4. Pin CI actions by full commit SHA with a version comment; add least-privilege `permissions:` blocks; restrict secrets from fork PRs.
5. Add jobs: dependency audit, image scan (Trivy or Grype), license check, secret scan (see `08-secrets-scan`); fail on High or Critical.
6. Generate an SBOM (CycloneDX or SPDX) on release builds.
7. Remove unused dependencies; avoid adding new ones (`.agents/skills/minimal-change/SKILL.md`).

## Step 3: Verify

- Audit output attached before and after; CI green with frozen installs.
- A deliberately unpinned action or vulnerable test dependency is flagged, then reverted.
- SBOM artifact is produced.

## Human actions required

- Approve major version upgrades that need manual testing; enable the git host's dependency alerts.

## Done when

No High or Critical known vulnerability remains without a documented mitigation and CI enforces the checks.

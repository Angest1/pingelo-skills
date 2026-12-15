# Remediation 11: Full security audit and residual vulnerability report

Controls: all SEC, OPS | Skills: `.agents/skills/security-audit/SKILL.md` (if installed), `.agents/skills/hardening-baseline/SKILL.md`, `.agents/skills/security-review/SKILL.md`

Goal: after the individual remediations, run a full audit of the entire codebase and produce a verified list of what remains.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/11-full-security-audit-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Prepare

1. If `.agents/skills/security-audit/SKILL.md` exists, follow it in its full audit mode. Respect its rule about the output directory: write raw audit output outside the repository or into an ignored folder, never into tracked source. If it is absent, perform the audit manually using the control tables of every installed guardrail skill.
2. Read `docs/compliance-profile.md` (or create it with `compliance-scoping`) and `docs/endpoints.md` if present.
3. Run `bash .agents/audit/scan.sh all` for a baseline and keep the output.

## Step 2: Audit coverage (cover each, mark pass, fail, or not applicable)

- Secrets and configuration, supply chain, authentication and sessions, authorization and tenant isolation, input handling and injection, SSRF and file handling, uploads and object storage, cryptography usage, headers, CORS and cookies, rate limiting, caching and streaming safety, logging and PII, payments and webhooks, container and proxy configuration, mobile client (if any), error handling and information disclosure, business-logic abuse (quota bypass, plan gating, free-tier abuse, IDOR on shared links and sessions).
- For multi-step flows trace the full path: sign-up to payment to entitlement; link share to session join to tracking updates.

## Step 3: Report

1. For each finding: severity (Critical, High, Medium, Low), control ID, location, evidence (redacted), exploit scenario in one sentence, recommended fix, effort estimate.
2. Do not fix everything automatically. Fix only Critical and clearly safe High findings with minimal diffs and tests; list the rest as follow-ups with owners.
3. Deduplicate against earlier reports in `.agents/remediation-reports/`.
4. Report verdict: PASS, PASS WITH ACCEPTED RISKS, FAIL (any open Critical is FAIL).

## Step 4: Verify

- Re-run scanners and the project's tests after fixes; paste the before and after summary.
- Confirm no new secrets or vulnerability details are present in tracked files.

## Human actions required

- Credential rotations, provider dashboard settings, penetration testing by a third party for high-value launches, and scheduling the next audit (quarterly or on major change).

## Done when

A single report lists every remaining risk with an owner and a date, and no Critical is open.

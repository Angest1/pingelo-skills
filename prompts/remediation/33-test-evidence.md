# Remediation 33: Make test results auditable (traceability, reports, gates, release evidence)

Controls: TST-02.1 to TST-02.16 | Skill: `.agents/skills/test-evidence/SKILL.md` (read it first if present; otherwise follow this prompt) | Templates: `.agents/templates/test-strategy.md`, `.agents/templates/test-evidence-report.md` | Tool: `.agents/audit/scan.sh traceability`

Goal: a third party can verify what the tests cover, that they ran, with which result, on which commit and reproducibly, with retained artifacts and explicit gates and waivers.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/33-test-evidence-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

Additional rules for this prompt:

- Numbers in evidence documents come from runner output or CI artifacts; never type results from memory.
- Do not lower thresholds or add ignore markers to reach a gate. If a gate cannot be met now, write a waiver with owner and expiry.
- Do not copy production data into fixtures or reports.

## Step 1: Analyze (read-only)

1. Requirements: where are requirement and acceptance IDs defined (`FR-`, `NFR-`, `US-`, `AC-`, `REQ-`)? Run `bash .agents/audit/scan.sh traceability` and record covered, uncovered and orphan IDs.
2. Test design: does `docs/testing/test-strategy.md` exist and match reality (levels, techniques, thresholds)?
3. CI: does it run the same command as local runs? Are required checks blocking merge? Are JUnit-style results and coverage reports published as artifacts and for how long? Is the commit SHA, runtime and dependency versions, seeds and time source recorded?
4. Coverage: line and branch for the suite, and for changed lines; current thresholds; ignore markers count (`scan.sh tests`); is a mutation score measured for critical modules?
5. Flakiness: known flaky tests, retries in CI, quarantine practice, existing registry.
6. Determinism and data: wall clock, network, ordering and shared-state dependencies; test data origin (any production personal data or secrets in fixtures, snapshots, logs?).
7. Security and non-functional tests derived from requirements (authorization matrix, input validation negatives, rate limits, performance budgets).
8. Release process: is there a release evidence record, who signs it, how are known failures accepted?

## Step 2: Report

Write `.agents/remediation-reports/33-test-evidence-<YYYY-MM-DD>.md` with a table per control (ID, status `met` / `partial` / `gap`, evidence path or reason) and the proposed changes in priority order.

## Step 3: Fix

1. Traceability: add requirement IDs to test names or tags (using the stack's native mechanism), register markers where needed, and add a CI step that generates the matrix and fails on uncovered requirements not covered by a waiver.
2. Test strategy: create or update `docs/testing/test-strategy.md` from the template with the real decisions (levels, techniques, thresholds, data policy, evidence).
3. Reports and artifacts: configure the runner to emit JUnit-style XML and coverage reports; upload both as CI artifacts with the required retention; print runtime and dependency versions and seeds at the start of the run; use one documented command for local and CI.
4. Gates: make required checks block merge; set changed-line coverage and suite thresholds at the values the team confirms; add a check that the skipped-test count does not grow and that waivers have not expired; keep ignore markers commented and counted.
5. Flakiness: create `docs/testing/flaky-registry.md`, move flaky tests to a quarantined, still-reporting job, log and count retries.
6. Determinism and data: inject clocks and randomness, remove order dependencies, replace real network or production services in unit tests with fakes, replace production-derived data with synthetic data.
7. Security tests: add executable tests for the authorization matrix, validation negatives and rate limits that the guardrail skills require; link them to requirement IDs.
8. Release evidence: create the release evidence report from the template for the current release, filled from real artifacts; add it to the release checklist.

## Step 4: Verify

- Traceability matrix: no uncovered requirement outside waivers.
- A CI run shows downloadable result and coverage artifacts whose counts match the console output.
- A fresh clone plus the documented command reproduces the counts.
- Gates fail when expected (try a deliberately failing test, a lowered threshold and an expired waiver on a branch, then discard).

## Human actions required

- Confirm thresholds, retention periods and who signs release evidence.
- Configure branch protection and required checks on the repository host.
- Review waivers and the flaky registry deadlines.

## Done when

Requirement-to-test traceability is generated, reports and coverage are retained as artifacts, runs are reproducible, gates and waivers are enforced, and a signed release evidence report exists.

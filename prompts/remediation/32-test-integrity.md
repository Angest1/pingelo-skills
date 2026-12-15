# Remediation 32: Audit and repair tests that do not verify anything

Controls: TST-01.1 to TST-01.16 | Skill: `.agents/skills/test-integrity/SKILL.md` (read it first if present; otherwise follow this prompt) | Tools: `.agents/audit/scan.sh tests`, `.agents/audit/red-green.sh`

Goal: find tests that cannot fail or only echo the code (tautologies, vacuous tests, mock theater, weakened or skipped tests, test-aware production code, forced-green CI), replace them with tests that verify behavior against an independent oracle, and prove it with fail-to-pass or single-fault evidence.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/32-test-integrity-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

Additional rules for this prompt:

- Never make a test pass by weakening it. If a test fails because production behavior is wrong, fix production (or report it); if the specification changed, cite it; if the test was wrong, fix it and show it now fails for the right reason.
- Every number you report (passed, failed, skipped, duration, exit code) must come from the runner's output in this session. Say "not run" for anything you did not run.
- Leave temporary mutations out of the working tree: restore with `git checkout -- <file>` and confirm `git status` shows only intended changes.
- Do not change coverage thresholds, test discovery or CI test steps to get green.

## Step 1: Analyze (read-only)

1. Discover the test stack: runner, assertion library, mocking tools, coverage and mutation tools, how CI runs tests. Run the project's test command once and record the counts and exit code as the baseline.
2. Run `bash .agents/audit/scan.sh tests`. Group findings by control: focused and skipped tests, tautologies, tests without assertions or with weak ones, mock-only files, unawaited promise assertions, swallowed errors, fixed sleeps, test-aware production code, low thresholds, discovery weakening, CI steps forced to pass or retrying.
3. Sample by risk: read the tests of the highest-risk modules (authentication, payments and money, data isolation, validation, security controls) in full. Classify each sampled test as genuine, weak or fake, with the reason (for example "expected value computed with the same formula as the code").
4. If a mutation tool is available or installable without adding a project dependency, run it on the highest-risk module (diff-based if possible) and record the score and the surviving mutants. If not available, perform manual single-fault checks (see the skill) on ten sampled tests.
5. Check each skipped, focused or expected-failure test: is there a reason, an owner and an expiry?

## Step 2: Report

Write the report to `.agents/remediation-reports/32-test-integrity-<YYYY-MM-DD>.md`: baseline counts, a table of findings (control ID, severity, `file:line`, evidence, planned fix), the sampled-test classification, mutation or single-fault results, and what you will not touch with the reason.

## Step 3: Fix, smallest change first

1. Remove or rewrite tautologies and assertion-free tests: assert an observable outcome with an expected value from the specification, a hand-worked example, a published vector or an invariant.
2. Replace over-mocked tests: keep doubles at boundaries (network, clock, randomness, third-party services), prefer fakes or real adapters in disposable environments, add outcome assertions next to interaction assertions.
3. Un-skip, fix or delete-with-reason every skipped test; for those that must stay, record reason, owner and expiry in `docs/testing/waivers.md`.
4. Fix async tests (awaited or returned promises, assertion counts), remove conditional assertions and swallowed exceptions, replace fixed sleeps with injected clocks or bounded polling.
5. Remove production branches that detect test execution; make the test supply its own configuration through dependency injection or environment-specific wiring instead.
6. Snapshots: review each snapshot diff; replace large opaque snapshots with targeted assertions; remove auto-update flags from CI scripts.
7. CI and configuration: remove `|| true`, forced success and silent retries on test steps; make a zero-test run fail; keep or restore thresholds; do not widen ignore lists.
8. For each changed or new behavior test, prove fail-to-pass: run `bash .agents/audit/red-green.sh --cmd "<test command>"` when there is a production change, or a manual single-fault check for tests of existing behavior (record the fault and the failing assertion).

## Step 4: Verify

- Re-run the full suite: report counts, skips and exit code from the runner output next to the baseline.
- Re-run `scan.sh tests`: no HIGH findings left in files you changed, or each remaining one explained.
- Paste the red-green verdicts and single-fault records into the report; confirm `git status` is clean of temporary mutations.

## Human actions required

- Decide waivers for tests that cannot be fixed now (owner and expiry).
- Approve mutation-score break thresholds for critical modules and any coverage policy change.
- Review the report's "will not touch" list.

## Done when

No test in the audited scope is tautological, assertion-free or vacuous, every changed test has fail-to-pass or single-fault evidence, skips are tracked, CI cannot pass with zero tests or forced success, and the report's numbers match the runner output.

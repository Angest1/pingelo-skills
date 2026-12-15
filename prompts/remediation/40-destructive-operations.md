# Remediation 40: Destructive operations (plan, confirm, recover, deny, log)

Controls: OPS-04.1 to OPS-04.16 | Skill: `.agents/skills/destructive-operations/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: no code path can delete, overwrite or purge something the user did not see in a plan and confirm, and everything recoverable stays recoverable.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first. Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/40-destructive-operations-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do goes under "Human actions required", never silently skipped.

## Step 1: Analyze (read-only)

1. Inventory every destructive call (files, records, objects, caches, external cleanup commands, jobs, migrations, scripts) and the check that guards it.
2. For each path: who builds the target list, where the plan lives, when it is validated, what happens on failure, whether links can be followed, whether a second path skips the guard.
3. Compare the normalization used by the check with the one used by the deletion.
4. Read the tests: sandbox, escape guard, coverage of denylisted spellings, links, races and partial failure.

Write the report with one row per control: status, evidence, severity.

## Step 2: Fix

1. Add the missing two-phase plan, single-use identifier, trusted-side confirmation and recoverable default.
2. Unify canonicalization in one function; re-check immediately before each deletion; refuse links at every level.
3. Make the denylist compiled in and evaluated on every path, including background, resume and elevated ones.
4. Add per-item outcomes, the append-only log and measured results.
5. Add the missing regression tests and prove them fail-to-pass.

## Step 3: Verify

- The denylist table test and the external canary test pass.
- An unknown, expired or reused plan identifier is rejected.
- A forced failure of the recoverable mode leaves the item in place.
- Record the implementation in the project skill that extends `destructive-operations` (control coverage table) and run `skill-sync.sh lint`.

## Human actions required

- Decide which categories may ever be deleted permanently.
- Approve the denylist.

## Done when

Every OPS-04 control has a status with evidence and no destructive call is reachable without its guard.

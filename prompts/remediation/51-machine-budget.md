# Remediation 51: Machine budget for heavy local work

Controls: OPS-06.1 to OPS-06.11 | Skill: `.agents/skills/machine-budget/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: heavy local jobs (workspace builds and tests, mutation runs, container builds) run inside a budget, one at a time, with capped parallelism, measured free RAM and disk, bounded build output and no retry loops after a resource failure.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency.
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Do not stop, kill or delete anything another session or person started. Do not delete build directories of other projects.
- Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/51-machine-budget-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. Measure free RAM, free disk on the build drive, CPU count and the size of the build output per package.
2. List the scripts, CI steps and phase prompts that start heavy jobs, and note which ones set a parallelism cap, a timeout or a total deadline.
3. Check whether `.agents/machine-budget.json` exists and whether the `heavy-command-guard` hook is installed for each agent (`node .agents/install.mjs --check`).
4. Check the handoff and phase prompts for scratch copies of the project (worktrees, mutation workspaces) that were never removed.

## Step 2: Fix

1. Add `.agents/machine-budget.json` with the defaults from the skill, adjusted only by a recorded user decision.
2. Re-run the installer so the guard hook is registered.
3. Add the parallelism cap and timeouts to the scripts and phase prompts that lack them, and move long verification out of phase sessions into the orchestrator's serial queue.
4. List the stale scratch copies in the report and ask the user before removing any of them.

## Step 3: Verify

Run `node .agents/test-hooks.mjs`. Start one heavy command that breaks the budget (for example `cargo mutants` with no scope) and confirm that the guard asks before it runs. Paste the real output into the report.

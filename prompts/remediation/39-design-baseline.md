# Remediation 39: Design baseline (source of truth, conflict order, tokens, motion, evidence)

Controls: DSN-00.1 to DSN-00.10 | Skill: `.agents/skills/design-baseline/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: one design document rules the interface, design skills have an order, tokens replace literals, and no bundled executable runs without consent.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first. Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/39-design-baseline-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do goes under "Human actions required", never silently skipped.

## Step 1: Analyze (read-only)

1. Find the design document, token files, themes, the conflict order in `AGENTS.md` and the installed design skills (compare them with the lock: `install.sh --check`).
2. List raw color, spacing, radius and easing literals outside token files; motion on layout properties; missing reduced-motion paths; runtime third-party hosts.
3. Measure contrast and focus visibility per theme on the main views, including translucent and gradient surfaces.
4. List hooks, launchers or binaries installed by design skills and who approved them.

Write the report with one row per control: status, evidence, severity.

## Step 2: Fix

1. Create or complete the design document from the code as it is; ask the human to confirm identity decisions, never invent them.
2. Record the conflict order and the executable-consent rule in `AGENTS.md`.
3. Replace literals with semantic tokens without changing rendered values; fix contrast, focus and reduced-motion failures.
4. Restore edited vendored skills and move the deviation to a project skill.

## Step 3: Verify

- Rendered evidence per theme, size and state; contrast numbers before and after.
- The diff touches presentation files only; the project's tests and lint pass.
- Record the implementation in the project skill that extends `design-baseline` (control coverage table) and run `skill-sync.sh lint`.

## Human actions required

- Confirm brand and identity decisions.
- Approve or reject any binary or hook a design skill wants to run.

## Done when

Every DSN control has a status with evidence and no vendored skill differs from its pin.

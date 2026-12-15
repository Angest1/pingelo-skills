# Remediation 30: Reconcile project skills with the base library

Skills: `.agents/skills/skill-maintenance/SKILL.md`, the base skills named below | Template: `.agents/templates/project-skill.md` | Tool: `.agents/audit/skill-sync.sh`

Goal: connect the project's own skills to the base library. Every project skill declares which base skill it extends and carries a Control coverage table with evidence; gaps, accepted risks and upstream candidates are recorded. This is a documentation task: do not change application code.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/30-reconcile-overlays-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

Additional rules for this prompt:

- Do not rewrite existing skill content beyond adding the required structure; keep the project's own wording and decisions.
- Never mark a control `met` without evidence you verified in the code or tests during this session. Unknown means `gap` with a note "not verified".
- Never invent an accepted-risk decision. If a risk looks accepted by the code but no decision is written, record it as `gap` with the note "decision to confirm" and list it under Human actions.
- Do not delete a coverage row to make a gap disappear.

## Step 1: Inventory

1. List everything in `.agents/skills/`. Classify each directory: base skill (installed from the library, listed in `.agents/pingelo.lock`), project skill (written in this repository), or unknown. Compare with the routing table in `AGENTS.md`.
2. For each project skill note: subsystem, files it names, whether its description names real files, symbols and variables, and which base skills it relates to (use `.agents/skills/skill-maintenance/SKILL.md` and `docs/living-skills.md` naming guidance when present).
3. Run `bash .agents/audit/skill-sync.sh lint` and `refs` to get the starting state.

## Step 2: Structure each project skill

1. Add the frontmatter metadata: `kind: project` and `extends: <base-skill>` (comma-separated for several; coverage is then required for each).
2. Ensure the required sections exist (`Purpose and scope`, `Files`, `Control coverage`, `Common errors / traps`, `Upstream candidates`); create the missing ones from `.agents/templates/project-skill.md`, filling them from the code and the skill's existing text.
3. Fix the `Files` section: real paths with responsibilities; remove or correct paths that no longer exist (`skill-sync.sh refs` must pass).
4. Rewrite the frontmatter `description` if it does not name the real files, symbols and variables that should trigger the skill.

## Step 3: Fill Control coverage (one row per control of every extended base skill)

For each control ID in the base skill's Controls table:

1. Read the relevant code and tests. Decide the status: `met` (evidence: a path or test name in backticks), `partial` (what is missing), `gap` (what is missing and rough effort), `accepted` (the written decision, mitigations, date, who), `n/a` (why the control does not apply).
2. Prefer test names as evidence when a test proves the behavior; otherwise the file that implements it.
3. Keep notes short and factual. Link decision records where they exist.

## Step 4: Residual risk, manual steps, upstream candidates

1. Consolidate every `accepted` row into `Accepted residual risk` with mitigations and the condition that would reopen the decision.
2. Make sure `Manual steps` lists what cannot be done from the repository.
3. Add `Upstream candidates` for generic lessons that the base skill lacks (a missing control, a trap, a better recipe), as unchecked items with evidence. Do not copy project-specific names or secrets.

## Step 5: Report

1. Run `bash .agents/audit/skill-sync.sh lint`, `refs` and `coverage`; fix errors until lint passes.
2. Write the report (shape: `.agents/templates/remediation-report.md`): per project skill, coverage counts, the list of gaps ordered by control severity with the remediation prompt that fixes each (see `00-run-all.md`), accepted risks, upstream candidates.
3. Update the "Project skills" table in `docs/compliance-profile.md`.

## Human actions required

- Confirm or reject each accepted-risk decision that was inferred from the code.
- Assign an owner and a date to each `gap`; schedule the matching remediation prompts.
- Send the upstream candidates to the library maintainer (`scripts/harvest.sh` in the library).

## Done when

`skill-sync.sh lint` and `refs` pass, every project skill extends a base skill (or states none applies), every control has a coverage row with evidence or a reason, and the gap list is assigned.

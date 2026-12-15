# Maintenance 31: Promote upstream candidates into the library

Run this in the LIBRARY repository (pingelo-skills), not in a project. Inputs: one or more project paths. Skills: `skill-maintenance`, `docs/living-skills.md` (Promotion), `docs/guardrail-skills.md`.

Goal: turn generic lessons recorded in projects (`## Upstream candidates`) into verified, anonymized improvements of the base skills, controls, recipes and prompts, without breaking projects that already reference control IDs.

## Operating rules

- Work only in the library working tree. Do not edit the projects except to mark promoted items (propose that patch separately).
- Control IDs are stable: append new IDs with the next free number; never renumber, reuse or silently change the meaning of an existing control. To retire one, mark it `retired` in `docs/control-ids.txt` and explain why in the CHANGELOG.
- Verify every legal, policy or platform claim against a current primary source before writing it; say "verify with counsel" for jurisdiction-specific points. Do not copy a project's claim as fact.
- Anonymize: no project names, hostnames, plan names, secrets or internal paths in library text. Illustrative code uses neutral names.
- Keep the library agnostic: stack-specific content only in `Fix Recipes` of guardrail skills, labeled per stack.
- Do not run destructive commands; do not tag or publish.

## Step 1: Collect

1. Run `bash scripts/harvest.sh <project-a> <project-b> > /tmp/candidates.md` and read it fully.
2. Run `bash .agents/audit/skill-sync.sh coverage` (or read the project's coverage tables) to find controls that are `gap` or `n/a` in several projects: they may be unclear or too broad in the base.

## Step 2: Triage each candidate

For every item decide one outcome and record it:

| Outcome | When |
|---|---|
| Promote as a new control | A checkable rule that any project of that kind should meet |
| Amend an existing control | The rule exists but is wrong, incomplete or too strict (keep the ID, adjust text; if the meaning changes materially add a new control and retire the old one) |
| Add a recipe, trap or verification step | Useful guidance without a new rule |
| Reject | Project-specific, speculative, duplicate, or contradicted by a primary source |

## Step 3: Apply

1. Edit the owning guardrail skill: Controls table (new rows at the end of that skill's ID range), Detection, Fix Recipes, Verification, Anti-Patterns. Update the matching remediation prompt in `prompts/remediation/`.
2. If a scanner heuristic is cheap and low-noise, add it to `scripts/audit/scan.sh` with a test fixture; otherwise keep the control manual.
3. Regenerate the catalog and ID list: `bash scripts/gen-catalog.sh`.
4. Run `bash scripts/validate.sh` until it passes.
5. Add a CHANGELOG entry per promoted item (control IDs, one line), and bump `VERSION` (patch for text fixes, minor for new controls).

## Step 4: Report

Write `docs/upstream/<YYYY-MM-DD>.md` (or the maintainer's chosen location) listing each candidate and its outcome, the new or changed control IDs, the sources checked, and the projects to update: for each, the items to mark `[x]` with the new library version, and the `install.sh` plus `skill-sync.sh lint` steps that will surface the new controls as missing coverage rows.

## Done when

Every candidate has a recorded outcome, `validate.sh` passes, new IDs are appended and documented, and the project follow-ups are listed.

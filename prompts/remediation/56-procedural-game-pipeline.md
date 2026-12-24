# Remediation 56: Procedural game pipeline

Controls: GAM-05.1 to GAM-05.22 | Skill: `.agents/skills/procedural-game-pipeline/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: every generated asset has a contract, a reproducible generator and renders that a person approved, and the roadmap advances by verified milestones.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites. Engine problems belong to prompts `52` to `55`.
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Every finding cites a file, a line or a measured value. Do not report general advice.
- Never overwrite or delete an asset without a generator that can write it again. Report it instead.
- Do not change the topology, bone names or shape key names of an approved asset without the user's decision: every variant depends on them.
- Art direction belongs to the user. The approval of a render is theirs, not yours.
- Check free RAM and disk before bakes and renders, and run one at a time.
- Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/56-procedural-game-pipeline-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. List the project documents, and every number that appears in two of them with different values.
2. List each asset file with the script that writes it. Mark the ones with no script, and the ones with unknown origin.
3. Run each generator twice into a temporary folder and compare the results.
4. Read each GLB: size, front axis, bones, shape keys, materials, triangles, weights per vertex, connected pieces and open edges.
5. Render the preview views and measure the proportions against the references.
6. Check that each generator input is versioned or can be written again, and that approval images came from the exported file.
7. List milestones without a checkable exit, and work that started before its milestone was open.

## Step 2: Fix

1. Write the asset contract from what the files contain today, and mark what should change.
2. Add the contract check and `--render-preview` to the generators.
3. Correct one hero asset completely, in at most three passes, and stop for the user's approval.
4. Apply the approved solution to the other assets one by one.
5. Rewrite the exits of the open milestone as commands or approved renders.

## Step 3: Verify

Run the verification list in the skill. Paste the check output, the measured ratios, the image paths and the user's answers into the report.

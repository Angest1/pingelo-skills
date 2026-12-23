# Remediation 55: Unreal Engine 5.x game

Controls: GAM-04.1 to GAM-04.17 | Skill: `.agents/skills/desktop-game-dev/SKILL.md` and `references/unreal.md` (read them first if present; otherwise follow this prompt)

Goal: contrast is judged with a fixed exposure, one light path covers the project, assets arrive through an automated and checked import, and per-actor work does not decide the frame time.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites. An engine upgrade or a move to Substrate is a separate task.
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Every finding cites an asset path, a file and line, or a measured value. Do not report general advice.
- The skill's rules are a preventive baseline that was not run in the engine. Check each setting in the project's version, and report every difference.
- Binary assets do not merge: check out or lock them first, and save only the assets you changed.
- Converting a material to Substrate cannot be undone. Ask before doing it.
- Check free RAM and disk before compiling shaders or C++, and run one heavy build at a time.
- Art direction belongs to the user. Show before and after screenshots from the same camera.
- Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/55-unreal-game-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. Record the engine version, target hardware, scalability levels, light path, shadow method, Nanite and Substrate state.
2. List every `PostProcessVolume` with its exposure settings, tone curve changes and LUTs.
3. Fix the exposure temporarily in a copy of a level, and measure the grey card in sun and in shadow.
4. Open the Lumen Surface Cache view and list large surfaces without coverage and walls under 10 cm.
5. Count master materials and instances. List duplicated graphs, constant roughness and lost clear coat.
6. List actors and Blueprints that tick, repeated meshes that are not instanced, and meshes that use complex collision as simple.
7. Record the sub-stepping values and the rules that depend on frame rate.
8. Describe how assets are imported today, and which steps are manual.

## Step 2: Fix

1. Fix exposure first, then the light ratio, geometry for Lumen, shadows and contact, materials, and bloom last. Take a screenshot after each step.
2. Automate the import into one generated folder and check sizes in metres.
3. Replace duplicated graphs with instances.
4. Move ticking work and individual crowd actors to a manager with instances, where a profile shows the cost.

## Step 3: Verify

Compile, run the project's automation tests, and follow the checklist of `references/unreal.md`. Paste the import log, `stat` or Insights numbers from a packaged Test build and the screenshot paths into the report.

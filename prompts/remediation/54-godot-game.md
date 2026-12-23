# Remediation 54: Godot 4.8 game

Controls: GAM-03.1 to GAM-03.20 | Skill: `.agents/skills/desktop-game-dev/SKILL.md` and `references/godot.md` (read them first if present; otherwise follow this prompt)

Goal: the project passes a gate that detects broken files, light and contact follow the measured visual targets, imported materials keep what Blender exported, and physics gives the same result at any frame rate.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites. A Godot upgrade is a separate task.
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Every finding cites a file, a line and a measured or computed value. Do not report general advice.
- The skill's rules are a preventive baseline. If a measurement contradicts one, report the measurement.
- Close the editor before changing `.tscn`, `.tres`, `.import` or `project.godot` from outside.
- Art direction belongs to the user. Show before and after screenshots from the same camera.
- Never overwrite source assets. Delete nothing except the project's own `.godot/` cache, and only when a clean import is needed.
- Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/54-godot-game-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. Record the Godot version, build, renderer and the settings in `project.godot` for physics engine, tick rate, interpolation, contact shadows, multi-bounce occlusion, streaming and typing. A missing line means the default.
2. List every light, `WorldEnvironment`, ambient source, exposure, glow threshold and GI node. Mark scenes with two sources of diffuse indirect light, and effects the renderer ignores.
3. Measure the lit-to-shadow ratio with a grey card in one daytime scene.
4. For each GLB, compare its extensions with the imported material. Look for lost clearcoat, unlit scans and photos in emission.
5. List automatic trimesh colliders, allocating queries inside `_physics_process`, gameplay in `_process`, and crowds made of individual nodes.
6. List untyped scripts and what the current command-line check really covers.

## Step 2: Fix

1. Add the gate scene and make it pass.
2. Set Jolt by name and move gameplay to `_physics_process`, with a headless test at two frame rates.
3. Correct light, exposure, contact, GI and materials in that order, with a screenshot after each step.
4. Restore clearcoat on import, correct scans, and replace unreadable GLBs with a separate export.
5. Replace dense colliders and individual crowd nodes only where a profile shows the cost.

## Step 3: Verify

Run the five commands and the checklist of `references/godot.md`. Paste the real output, frame times from an exported release build and the screenshot paths into the report.

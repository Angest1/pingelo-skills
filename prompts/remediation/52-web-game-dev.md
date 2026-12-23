# Remediation 52: Web game visuals and runtime

Controls: GAM-01.1 to GAM-01.29 | Skill: `.agents/skills/web-game-dev/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: the scene has measured light contrast, one exposure, one tone mapping step, contact occlusion on the tiers that can pay for it, materials that vary and finished geometry; gameplay runs on one fixed clock and every world releases its GPU memory.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites. Add a dependency only when a control needs it and the user agrees.
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Every finding cites a file, a line and a measured or computed value. Do not report general advice.
- Art direction belongs to the user. Show before and after screenshots from the same camera, and ask before changing a recorded visual decision.
- Never overwrite source assets. Regenerated GLBs go to a new folder until the user accepts them.
- Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/52-web-game-dev-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. List every light, environment map, exposure writer, tone mapping step, grading shader and rim term, with file and line. Measure the lit-to-shadow ratio per biome and time of day.
2. List the quality tiers and which one enables occlusion, shadows, bloom and antialiasing. Record frame time (median and 95th percentile) per tier.
3. Inspect the delivered GLBs: extensions, normal bits, `COLOR_0`, clearcoat, roughness and albedo variation, bevels on near-camera pieces.
4. List the Blender scripts and the helpers they duplicate.
5. List the systems that use the frame delta, and the release functions that have no caller. Load and unload one world five times and record `renderer.info.memory`.
6. In scenes made in code, list visible props with hard edges, characters built from primitives, flat colours on main surfaces, crowds made of separate meshes or bodies, sliding feet, and impacts with no response. In single-HTML prototypes, check version pins, mute control, telemetry and CDN use.
7. Write down what is already correct, so that nobody "fixes" it.

## Step 2: Fix

Follow the order in the skill: light ratio, exposure and tone mapping, contact occlusion, materials, geometry, then clock and memory, and motion and game feel last. Take a screenshot and measure frame time after each step. Stop and ask when a step exceeds the frame budget.

## Step 3: Verify

Run the project's typecheck, tests and build, then the verification list in the skill. Paste the real numbers and the screenshot paths into the report.

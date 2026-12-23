# Remediation 53: Desktop game foundation (Rust and Bevy)

Controls: GAM-02.1 to GAM-02.18 | Skill: `.agents/skills/desktop-game-dev/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: the simulation runs headless on one fixed clock, the camera and lights follow the measured visual targets, every GLB loads in the pinned Bevy version, and generated assets are cached by version.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites. A Bevy upgrade is a separate task: do not mix it with these fixes.
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Every finding cites a file, a line and a measured or computed value. Do not report general advice.
- Check free RAM and disk before a full build, cap the jobs, and run one heavy build at a time.
- Art direction belongs to the user. Show before and after screenshots from the same camera.
- Never overwrite source assets, and delete nothing outside the project's own cache folder.
- Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/53-desktop-game-dev-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. Record the Bevy and physics crate versions, enabled features and Cargo profiles.
2. List the systems in `Update` that change gameplay state, and the simulation code that names view types.
3. List the camera components, every light, the ambient setting, the environment map and the exposure. Measure the lit-to-shadow ratio.
4. Run the game once and copy the renderer and asset loader warnings.
5. Inspect the GLBs for unsupported extensions, bevels, roughness variation and occlusion in vertex colour.
6. List generated assets: cost, where they are stored, what invalidates them, and whether they are committed.

## Step 2: Fix

1. Separate simulation and view only where a test needs it, and move gameplay to fixed schedules.
2. Correct light, exposure, contact and materials in that order, with a screenshot after each step.
3. Replace unsupported GLBs with a separate Bevy export.
4. Add the versioned cache for assets whose generation time the user notices.

## Step 3: Verify

Run format, Clippy, tests and a release build, then the verification list in the skill. Paste the real numbers, the log lines and the screenshot paths into the report.

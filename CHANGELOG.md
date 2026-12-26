# Changelog

All notable changes to `pingelo-skills` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- **Installed files stay out of git by default** (`install.mjs`, `hooks/lib/git-visibility.mjs`): what the installer creates is listed in `.git/info/exclude` and the project's `.gitignore` is no longer touched, so publishing a project does not publish the workflow. `--versioned` shares it with a team (and is what a project that already tracks `.agents/` keeps doing); `--local` switches back. Files that already existed are never excluded, and nothing is untracked automatically. In local mode the Husky `pre-commit` hook is not modified.

### Added
- **`phase-orchestration` multi-agent rule 24, "No probe runs"**: an orchestrator never spends tokens on a trial prompt to check a model or agent CLI. It uses free local commands before delegating, and checks the model on the delegated phase itself. Referenced from `agent-clis.md` and the anti-patterns.

## [1.16.1] - 2026-12-24

### Fixed
- **Zero-friction `Read-Before-Write` (`gate-reads.mjs`, `manifest.json`, `matcher.mjs`, `state.mjs`)**:
  - Added `readGatePatterns` so static rules (`audit-rules.mjs`, 85/85) keep 100% coverage over all source files while `Read-Before-Write` only requires the compact domain router (`hardening-baseline`, `compliance-scoping`, `test-integrity`) on matching security/privacy/test paths instead of forcing 10 full skills on every plain `.ts` file.
  - Scoped `integrations` `readGatePatterns` to AI/provider/Meta paths (excluding generic `*webhook*`) and narrowed its `requiredReads` to `ai-providers`.
  - Added concise CSV/spreadsheet formula neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`) reminder to `hardening-baseline` Endpoint Checklist item #4 so reading the compact router preserves CSV formula-injection defense without forcing `input-hardening` on every edit.
  - Ignored writes outside `projectRoot` (such as agent temp scratchpad files).
  - Added 4-hour SHA-256-verified workspace read sharing (`.agents/.state/workspace-reads.json`) so sibling subagents do not re-read unchanged skills 5+ times.
- **`scripts/pingelo-exec.mjs`**: Fixed Windows `.cmd`/`.bat` spawning when Node/npm lives under paths with spaces (e.g. `C:\Program Files\nodejs\npm.cmd`) by invoking `cmd.exe /d /s /c` with `windowsVerbatimArguments: true`, eliminating `"C:\Program"` command splits and Node `[DEP0190]` deprecation warnings.
- **`machine-budget.mjs` (`heavy-command-guard.mjs`)**:
  - Stripped heredoc bodies and quoted strings before evaluating heavy command patterns so writing Markdown reports or shell scripts mentioning `docker build` / `vitest` never triggers false RAM `ask` pauses.
  - Added layered config precedence (`defaults` -> `~/.agents-machine-budget.json` / `PINGELO_MACHINE_BUDGET_PATH` -> `<repo>/.agents/machine-budget.json` -> `PINGELO_BUDGET_MODE` / `PINGELO_MIN_FREE_RAM_GB`) and generalized concurrent heavy process detection (`cargo-mutants`, `cargo`, `docker-buildx`) for `maxHeavyJobs`.
- **Vendored `pingelo-mcp` `0.3.1`**: Added 15-minute `warn` cooldown (preventing repeated `additionalContext` spam), allowed `.env.*.example` / `*.env.example` templates, and eliminated heredoc/metadata (`git check-ignore`, `docker inspect`, `cat > file <<'E'`) secret false positives.

## [1.16.0] - 2026-12-24

### Added
- **Autonomous Verified Runner (`scripts/pingelo-run.mjs`)**: Headless deterministic loop over `plan.json` with isolated `git worktree` (`feat/<slug>`), idempotent resume, agnostic adapters (`agy`, `claude`, `codex`, `custom`, `mock`), cold-context Critic gate, secret scan before commit, and circuit breaker.
- **`code-critic` skill (`.agents/skills/code-critic/SKILL.md`)**: Adversarial cold-context auditor emitting strict JSON pass/fail verdicts against Spec, ADRs, `git diff`, and `pingelo_impact`.
- **Runtime Verifier (`scripts/runtime-verify.mjs`)**: Lightweight Playwright headless check for `pageerror`, `console.error`, local HTTP `>= 400`, and compact a11y snapshots (`<= 3,000` chars/route), with clean degradation when Playwright is absent.
- **Execution Security & Plan Stop Guards**: Dedicated `.agents/hooks/command-security-guard.mjs` (destructive commands always blocked + `allowedDependencies` guard) and `.agents/hooks/pingelo-stop-guard.mjs` (factory-only plan continuation with max-attempt and unchanged-diff circuit breakers), wired across Claude, Gemini, and Cursor.
- **Auto-Profile Detector (`.agents/hooks/lib/detect-profile.mjs`)**: Deterministic `lite` / `standard` / `factory` profile detection with manifest-fingerprint caching and `.pingelo-cache/repo-profile.json` contract shared with `pingelo-mcp` 0.3.0.
- **Smart Terminal Wrapper (`scripts/pingelo-exec.mjs` + `scripts/lib/exec-trimmer.mjs`)**: Strips ANSI/CR noise, redacts secrets, saves `.pingelo-cache/logs/*.raw.log` (24h TTL), extracts targeted errors for Docker/BuildKit, JS/TS, Python, and Rust, and integrates into `pingelo-run.mjs`.
- **Docker Dev-Loop Reference (`.agents/skills/reframe-app/references/docker-dev-loop.md`)**, templates (`templates/plan.example.json`, `templates/adr-template.md`), local telemetry (`scripts/lib/metrics.mjs`, `scripts/metrics-summary.mjs`), and 5 offline golden micro-evals (`scripts/eval-runner.mjs`, `evals/cases/`).

### Changed
- Vendored **`pingelo-mcp` 0.3.0** (with profile-aware `pingelo-mcp-guard.mjs` and 15-minute anti-loop circuit breaker).
- `install.mjs` and `sync.mjs` now persist `"profile": "auto"` + `"detected"` in `.agents/skills-lock.json` and distribute runtime scripts to `.agents/scripts/`.
- `reframe-core.mjs` unlocks a craft domain when reading any file under `<skill>/references/`, and `gate-reads.mjs` disables craft skill gates in `lite` profile.

## [1.15.0] - 2026-12-24

### Added
- **`procedural-game-pipeline`**: GAM-05.19 to GAM-05.22. Art direction in the user's words, revisions reviewed against the current version, approval images from the imported file, and generator inputs that cannot be lost.
- **`procedural-game-pipeline`** references: doll-like faces with approved proportions, how a smile sinks a muzzle, repainting one region over baked maps, and the three-column review board.
- **`desktop-game-dev`** (`godot-characters.md`): painted catchlights, fur on closed lips, and importing variants that share maps.

### Fixed
- **Stop hook loop (`audit-rules.mjs --hook`)**: it ignored `stop_hook_active` and blocked every end of turn while an error stayed open, up to the 9-block cap of Claude Code, with a full model call each time. It now blocks at most once per turn and once per error and session. The pre-commit hook still blocks every error.
- **The same loop in other providers**: the Stop hook reads the loop flag of each one (`stop_hook_active` in Claude Code, Codex and Gemini CLI, `continuationActive` in Antigravity, `loop_count` in Cursor, which imports the hooks of `.claude/settings.json` with no limit of its own). Without a flag, a session id or a writable state it lets the turn end. `test-guards.mjs` simulates the turn cycle of each provider.
- `sec-no-sql-string-interpolation` no longer flags tags that bind their values (`sql`, `$queryRaw`, `$executeRaw`). `raw()` and `unsafe()` are still flagged.
- `tst-await-promise-assert` finds the `await` when the assertion spans several lines.

## [1.14.0] - 2026-12-23

### Added
- **`ui-motion-ergonomics`**: DSN-02.27 to DSN-02.29. Loops for demo effects instead of scroll, moving line art drawn by the GPU, and one shader program per theme.
- **`ui-ux-core`**: DSN-01.28. Real published work near the first action.
- **`mobile-nav-menu`**: DSN-04.17. Theme and language inside the mobile menu.
- **`social-hub`**: DSN-05.16. A hub that never flickers while scrolling.
- **`test-evidence`**: TST-02.21. Smoothness measured per section, on a first and a return visit.

### Changed
- DSN-02.26 asks live backgrounds for `60fps` instead of `30fps` at rest.

## [1.13.0] - 2026-12-23

### Added
- **`ui-ux-core`**: DSN-01.20 to DSN-01.27. Areas that switch every color of their tone together, skeletons with the shape of the real view, branded loading screen, themes that differ from the first screen, tables as cards, landing rhythm, featured cards that fit, and admin views that use the width.
- **`ui-motion-ergonomics`**: DSN-02.24 to DSN-02.26. Animated anchor links, header over pinned scenes, and live backgrounds that do not cost the first load.
- **`ui-anti-slop-audit`**: DSN-03.25. Origin of every image, and AI images replaced or declared.
- **`container-vps-hardening`**: OPS-01.20 and OPS-01.21. Live reload in development, and opening the development site from a phone through a tunnel.
- **`test-evidence`**: TST-02.20. Visual review with data that fills the views.
- **`release-validation`**: the running container is rebuilt and checked before handing over the turn.

### Changed
- DSN-03.24 no longer asks for a band half a viewport tall between sections: it left empty space.

## [1.12.0] - 2026-12-23

### Added
- **`ui-ux-core`**: DSN-01.12 to DSN-01.19. Header transparent at the top, URL fields that accept a bare domain, own dropdowns, one focus ring, own scrollbar without layout shift, sidebars that fit, pinned scenes that survive the mobile browser bar, and live counters that stay in the result.
- **`ui-motion-ergonomics`**: DSN-02.21 to DSN-02.23. Motion by default within a budget, one driver per element, and connectors that share geometry with the shape they point to.
- **`ui-anti-slop-audit`**: DSN-03.22 to DSN-03.24. Finish pass on every section touched, no stand-in AI photos, and no hard cuts between sections.

### Fixed
- README stated 619 controls; the generated catalog has 771.

## [1.11.0] - 2026-12-23

### Added
- **`video-prod`** (universal, pack `core`): videos as code, audio first and headless, from a versioned `video.spec.json` (template included). `references/video-craft-lexicon.md` holds 37 techniques in 6 sections and 4 presets by video type.
- **`video-prod/scripts/video-qa.mjs`**: Node.js with the system `ffmpeg` and `ffprobe`. Checks resolution, frame rate, audio and video length, loudness, true peak, black frames and silence, and draws one contact sheet with the safe zones. Without FFmpeg it exits with code 3 and a clear message. `.agents/test-video-qa.mjs` covers it, with real clips when FFmpeg is available.
- **Read gate for videos** (`.agents/hooks/lib/video-prod.mjs`), with `PINGELO_VIDEO_PROD_MODE`, `PINGELO_VIDEO_PROD_MIN_LINES` and `PINGELO_SKIP_VIDEO_PROD`. `lib/craft-router.mjs` gives each file one owner, in the order `video-prod`, `reframe-game`, `reframe-app`.
- **`reframe-app`** (universal, pack `core`): turns vague web, SaaS, PWA or API requests into 5 to 8 named techniques with budgets, contracts and a failure path before coding. `references/app-craft-lexicon.md` holds 54 techniques in 6 sections and 3 product presets, read one section at a time.
- **Read gate for apps** (`.agents/hooks/lib/app-reframe.mjs`): in web, SaaS and backend projects, a new product file or an edit of 25 or more new or modified lines needs `reframe-app` read once per session. A gameplay file never reaches it. Configure it with `PINGELO_APP_REFRAME_MODE`, `PINGELO_APP_REFRAME_MIN_LINES` and `PINGELO_SKIP_REFRAME_APP`. The three gates share `lib/reframe-core.mjs`.
- **`reframe-game`** (universal, pack `games`): turns vague game requests into 5 to 8 named techniques with starting numbers and an architecture safeguard before coding. `references/game-craft-lexicon.md` holds 54 techniques in 6 sections and 3 genre presets, read one section at a time.
- **Read gate for games** (`.agents/hooks/lib/game-reframe.mjs`): in game projects, a new gameplay file or an edit of 25 or more new or modified lines needs `reframe-game` read once per session. Smaller edits, other projects and projects without the skill pass. Configure it with `PINGELO_GAME_REFRAME_MODE`, `PINGELO_GAME_REFRAME_MIN_LINES` and `PINGELO_SKIP_REFRAME_GAME`.
- `/reframe-app`, `/reframe-game` and `/video-prod` commands for Claude Code.
- `scripts/check-reframe-skills.mjs`, called by `scripts/validate.sh`: size budget, anchors, presets, and that presets cite only catalogued techniques. `.agents/test-reframe-game.mjs`, `.agents/test-reframe-app.mjs` and `.agents/test-video-prod.mjs` cover it, the installation and the gates.

### Changed
- `web-game-dev`, `desktop-game-dev` and `procedural-game-pipeline` point to `reframe-game` for mechanics design and juice passes; `design-baseline`, `hardening-baseline`, `architecture` and `performance-review` point to `reframe-app`.

### Fixed
- The test suites no longer depend on `PINGELO_MCP_HOME`. On a machine that had it set, `test-pingelo-guard.mjs` failed 2 of 5 tests because the installer turned the real server on. A new test covers that switch with a fake checkout.
- `test-hooks.mjs` measures hook latency as `test-memory.mjs` does: a warm-up run, then the median minus a bare Node start, with a budget of 100 ms. The old limit of 150 ms included the Node start and failed at random on a busy machine.

## [1.10.0] - 2026-12-23

### Added
- The first install in a project turns the `pingelo-mcp` server on for every client when `PINGELO_MCP_HOME` is set; `--uninstall` turns it off. Later installs respect a project where it was turned off.
- `PINGELO_LANG=es` switches the hook messages to Spanish.

### Changed
- Hook messages (read gate, session start, pre-compact, handoff guard, machine budget) are in English by default. They were in Spanish.
- `pingelo-mcp` 0.2.0: caller lists follow shared instances, typed fields, parameters, base classes and interfaces, and calls it cannot resolve are listed instead of dropped. The skill tells agents not to repeat those lists with `grep`.

## [1.9.1] - 2026-12-23

### Changed
- `pingelo-mcp` 0.1.1: the guard lets agents read source code whose name only mentions `secret` or `credential` (`secret-crypto.ts`). It still blocks `secrets.ts`, `secrets/` folders and any file that is not source code.

## [1.9.0] - 2026-12-23

### Added
- **`pingelo-mcp`** (pack `core`), a skill generated by the `pingelo-mcp` project: query the code graph (map, context, impact, health) before searching the whole repository.
- **`pingelo-mcp-guard.mjs`**, a hook wired for Claude Code, Gemini CLI, Antigravity and Cursor. It always blocks reads of sensitive paths (`.env`, keys, `*secret*`, `*credential*`). In projects that use pingelo it also warns about blind repository-wide searches (`PINGELO_GUARD_MODE=block` stops them).
- `scripts/vendor-pingelo-mcp.mjs`: generates the package, copies it and pins it in `skills-lock.json`, with `--check` and `--verify`.
- `.agents/test-pingelo-guard.mjs`: pins, wiring, uninstall, and that no distributed file is blocked by the guard.
- `docs/pingelo-mcp-integration.md`.

### Changed
- **Renamed** the skill `secrets-hygiene` to `key-hygiene` and the prompt `08-secrets-scan` to `08-key-scan`. The `pingelo-mcp` guard always blocks paths that contain `secret`, while the read-before-write gate requires this skill, so agents could not edit code. Control IDs (`SEC-01.x`) and rules are the same. Projects that name the old skill in their own files (compliance profile, project skills) must update that name.

## [1.8.0] - 2026-12-22

### Added
- **`procedural-game-pipeline`** (GAM-05, 18 controls), a router in the `games` pack for 3D games whose assets are all made by code. It covers game documents, vertical slice, definition of done, the asset contract, continuous organic characters with one canonical skeleton, and a visual review loop that ends with the user's approval. Rendering rules stay in the engine skills.
- **`blender_polish.py --render-preview`** and `render_previews()`: orthographic PNGs at one scale, with the metres per pixel in `views.json`. Existing functions keep their signatures, and exported files are byte for byte the same as before.
- Remediation prompt `56-procedural-game-pipeline` and the read-before-write domain `games-pipeline`.
- `references/godot-characters.md` in `desktop-game-dev`: shell fur, two-layer eyes, growth stages with matching bones, procedural idle and settings for small subjects, all run in Godot 4.8 with measured cost.

### Fixed
- `docs/architecture.md` gave an old number of remediation prompts.
- `references/godot.md`: `check_project.gd` skips folders with `.gdignore`, as the editor does. Added how to avoid storing the textures of a GLB twice.

## [1.7.0] - 2026-12-22

### Added
- **Godot 4.8 in `desktop-game-dev`** (GAM-03, 20 controls) with `references/godot.md`. A preventive baseline whose code ran in the engine: project settings, stage with quality tiers, light probe, clearcoat import plugin, photo-scan and Makima import scripts, baked-animation hordes, HDR trails, a command-line gate and headless tests.
- **Unreal Engine 5.x in `desktop-game-dev`** (GAM-04, 17 controls) with `references/unreal.md`. A preventive baseline from the official documentation, marked as not run.
- Remediation prompts `54-godot-game` and `55-unreal-game`.
- The `games-desktop` read-before-write domain also matches Godot files and Unreal projects. C++ files match only inside a `Source/` folder.

### Unchanged
- `web-game-dev`, the Bevy controls (GAM-02) with their `snippets.md`, and `blender_polish.py`.

## [1.6.0] - 2026-12-22

### Added
- **New `games` pack** with two guardrail routers, written from the audit of a finished Three.js game that looked flat despite having the right technology:
  - **`web-game-dev`** (GAM-01, 29 controls): Three.js and TypeScript. Measured lit-to-shadow ratio, one owner for exposure, tone mapping and rim light, contact occlusion per quality tier, material variation, finished geometry, one fixed clock, and GPU memory release.
  - **`desktop-game-dev`** (GAM-02, 18 controls): Rust and Bevy 0.20 with a table of 0.15 names. Headless simulation, HDR camera with AgX, SSAO and TAA, environment light as the only fill, GLB files Bevy can read, and a versioned disk cache.
  - Each has a `snippets.md` with code that was compiled and run.
- **Photorealistic procedural block in `web-game-dev`** (GAM-01.21 to GAM-01.29), for any genre, in modular projects or one `.html` file: bevelled props, lofted creatures, PBR sets from one height field, shell fur, instanced crowds with a spatial hash, procedural motion, game feel, and the two-pass rule. `references/threejs-photoreal-single-html.md` holds the contracts and `references/photoreal-starter.html` is a complete page to copy, run at its three quality levels.
- **`blender_polish.py`** (Blender 4.x and 5.x, one identical copy per skill): scene reset, PBR materials with clearcoat and occlusion, angle bevel with weighted normals, and GLB export that refuses unfinished meshes. Repeated runs give the same file. It has its own `--self-test`.
- Remediation prompts `52-web-game-dev` and `53-desktop-game-dev`.
- Read-before-write domains `games-web` and `games-desktop`. They match only shader, post-processing, WebGL and Bevy file names.
- `selftest.sh` fails when the two copies of `blender_polish.py` differ.

## [1.5.0] - 2026-12-22

### Added
- **Claude Code commands** (`.agents/sync/claude-commands.mjs`): install and `sync.mjs pull` write `/grill-me`, `/planning`, `/security-audit` and `/pingelo-code-review` into the project's `.claude/skills/`. Each is a short pointer to the skill in `.agents/skills/`, so nothing is duplicated. The review one carries a prefix because Claude Code ships its own `/code-review`. Skills with the same name that the project wrote are never touched. The other skills stay out on purpose: every command adds its description to every session.

## [1.4.0] - 2026-12-22

### Added
- **`scripts/audit/mutate-switch.py`** and its instrumenter `mutate-switch/` (Rust, `syn`, locked dependencies): mutation testing with one build. Every mutant is compiled in behind a runtime switch, coverage is taken per test, and each mutant runs only the tests that reach it, with a timeout. Phase-sized with `--diff`, `--resume` after adding tests, `--accepted` for survivors with a written reason. It refuses the main working tree, stops on a red base and restores the sources byte for byte.
- **`scan.sh tests` reads Rust**: tests are found by attribute, also inside `src/`. It reports tests without assertions (helpers that assert are followed), tautologies, only `is_ok`/`is_some`, early returns, conditional assertions, fixed sleeps and ignored tests.
- **`hardening-baseline`**: SEC-00.4, every security control has a test that fails when the control is removed, proved when the phase closes. SEC-00.5, records with a lifecycle follow a transition table that the server enforces, with tests for the forbidden transitions.
- **`test-integrity`**: TST-01.23, one build for all mutants. TST-01.24, the final audit closes when every mutant of the critical modules is killed or has a written reason; there is no target percentage.
- **`auth-hardening`**: SEC-04.14, a seeded administrator account has a way to change and recover its password.
- **`container-vps-hardening`**: OPS-01.19, no rebuild of a service with data without a way back (image tag, checked data copy, image and data restored together when there are migrations).
- **`destructive-operations`**: OPS-04.19, workspace cleanup by an agent: full listing, nothing that exists only there, literal paths, blocked targets left to the user.

### Changed
- **`specification`** and `templates/specification.md`: the state machine needs the full transition table, with refused transitions, final states and exceptions.
- **`phase-orchestration`**: closing a phase includes targeted mutations of its security controls and state transitions.
- **`heavy-command-guard`**: `mutate-switch.py` counts as a heavy job.

## [1.3.1] - 2026-12-22

### Fixed
- **`sync.mjs pull` now updates `.agents/audit/` and `.agents/remediation/`** from the hub's `scripts/audit/` and `prompts/remediation/`. Before, only `install` copied them, so a project never received new or fixed audit scripts (`verify-phase.sh`, `mutate-batch.py`). Lock keys use the project path; `migrate` compares against the mapped hub path. New `test-sync` case 4.
- **`sync.mjs pull --force`** removes the `.hub-incoming` copy that an earlier pull left for manual merge; it used to stay behind next to the resolved file. `test-sync` case 2 now asserts it instead of deleting it by hand.
- **`selftest.sh`**: the design-pack count and the third-party copy list are derived from the skills and `skills-lock.json` instead of fixed numbers (they had gone stale at 8 skills; the pack now resolves 15). 61 of 61 pass.
- **`test-memory` latency check**: one warm-up, then the median of 3 spawns, minus a bare Node start measured the same way. It measured Node's own start-up (about 55 ms on Windows) as hook cost and failed at random; the 100 ms and 150 ms budgets are unchanged.

## [1.3.0] - 2026-12-22

### Added
- **Handoff guard** (inside the existing `gate-reads` and `heavy-command-guard` hooks, so every installed agent gets it with no config change): a dated backup of `.agents/local/HANDOFF.md` before each write (last 20, identical copies skipped, in `.agents/local/handoff-respaldos/`), and a write that carries a secret is refused. Shell commands that mention the handoff get the backup too.
- **`scripts/audit/verify-phase.sh`**: checks a phase delivery in an isolated worktree (reset to the base, copy and byte check of the write set, formatting, lint, tests, `red-green.sh`), and warns when a listed migration already exists at the base with other content.
- **`scripts/audit/mutate-batch.py`**: a phase's targeted mutations from a JSON list, base green before and after, each `RED` with the name of the failing test, `RED?` when no test is named even on a re-run, full logs kept.
- **`scroll-overlap-audit.mjs`**: `--cookie name=value` (or `AUDIT_COOKIE`) to audit pages behind a login with a local test session.
- **`.agents/test-guards.mjs`**: tests for the handoff guard and the new machine-budget checks.

### Changed
- **`test-integrity`**: TST-01.21, a fail-to-pass whose red only fails to compile is completed by targeted mutations with named failing tests. TST-01.22, performance gates in release, worst of N after warm-up, no test-only setup, threshold never lowered.
- **`test-evidence`**: TST-02.19, shipped detectors are run against the product's own pages and benign domain wording; a false positive gets a new rule code.
- **`machine-budget`**: OPS-06.12, release builds with full LTO on low RAM (the guard now warns and suggests the LTO-off override for measurement). OPS-06.13, tests and headless browsers write temp files to the build drive (the guard warns on Windows when the temp folder is on the system drive).
- **`destructive-operations`**: OPS-04.17, atomic rewrites and backups of state that cannot be regenerated. OPS-04.18, applied migrations are never edited.
- **`input-hardening`**: SEC-03.13, headless browsers that load untrusted URLs check every subresource, redirect and frame against internal ranges, plus an egress block in the network.
- **`rust-web-stack`**: OPS-05.17, background jobs recover rows left in progress at startup. OPS-05.18, `EXPLAIN QUERY PLAN` and covering indexes before cache; `mmap_size` over a bigger per-connection cache.
- **`phase-orchestration`**: multi-agent rules 19 to 23 (launch on the user's turn and read truncated notices from files, verify what the agent could not, release-only gates run by the orchestrator, use the shipped verification scripts, self-scan before a gate); `agent-clis.md` gains Windows shell quirks.
- **`memory-protocol`**: atomic handoff rewrites, the automatic backup, and helper scripts in `.agents/local/scripts/`.
- **`ui-ux-core`**: DSN-01.11 audits pages behind a login with a test session.
- **Installer**: `.agents/local/handoff-respaldos/` and `.agents/local/scripts/` are added to `.gitignore`.

### Fixed
- **`cdp.mjs`** (ui-ux-core and tracking-consent): the temporary Chrome profile is now deleted when Chrome exits. Every audit run used to leave one behind in the system temp folder.

## [1.2.0] - 2026-12-21

### Added
- **`machine-budget` guardrail (`ops` pack, OPS-06.1 to OPS-06.11)**: heavy local work (workspace builds, test suites, mutation runs, container builds) runs inside a budget. It covers one heavy job at a time across all sessions and agents, capped parallelism, free RAM and disk checked before launch, bounded build output (package-scoped clean past a threshold), resource failures recognized (no diagnostic, `ENOSPC`, killed linker) and rerun once with less parallelism, phase sessions that do not launch long jobs, and safety blocks that are never worked around. Limits live in the optional `.agents/machine-budget.json`. Required read of the `ops-devops` domain. Remediation prompt `51-machine-budget.md`.
- **`heavy-command-guard.mjs` hook** (PreToolUse on `Bash|PowerShell`, Gemini `run_shell_command`, Cursor `beforeShellExecution`): before a heavy command that breaks the budget (unscoped `cargo mutants` or one without `--timeout`, `-j` above the cap, low RAM or disk, another mutation run active), Claude Code asks the user. Other agents get a warning. It never blocks. Wired by the installer and covered by test 5 of `test-hooks.mjs`.
- **`scripts/audit/mutate-one.py`**: manual single-fault check that restores the file byte for byte with a fresh timestamp and prints `RED`, `SURVIVED` or `NO-BUILD`.
- **`ui-ux-core/scripts/scroll-overlap-audit.mjs`** and **`tracking-consent/scripts/consent-check.mjs`**: passive headless Chrome audits with no dependencies. The first finds text collisions and sideways overflow per scroll step, skipping pairs in different fixed or sticky layers and measuring inline text by its line boxes. The second checks the banner layout, that reject and accept are equally prominent, that no third-party host is contacted after reject, that consent defaults to denied, and that no email, token or click id leaks.
- **`phase-orchestration/agent-clis.md`**: known quirks of `agy`, `codex exec` and orchestrated Claude Code sessions.

### Changed
- **`test-integrity`**: TST-01.17, mutation runs per phase cover only the phase's diff (`--in-diff` and equivalents), with a per-mutant timeout and a total deadline, run in series by the orchestrator. TST-01.18, a manual fault restores the file with a fresh modification time, and the suite runs before and after the batch. TST-01.19, isolated worktree for fail-to-pass proof and path-by-path commits when agents share a tree. TST-01.20, phased work starts from a base commit and every stage closes with its own commit and `red-green.sh` PASS before the next one starts.
- **`test-evidence`**: TST-02.17, idempotent QA scripts. TST-02.18, spreadsheet oracles without cached values are reproduced independently and frozen as literals.
- **`phase-orchestration`**:
  - New guardrail "Commit and prove every phase", plus a validation check on `git log`.
  - Reference material out of version control before the base commit.
  - Multi-agent rules 12 to 18: recorded autonomy mode with stop points intact, shared files edited in order, heavy verification owned by the orchestrator, the orchestrator's own visual gate, session continuity (handoff, durable helper scripts, a start prompt, sub-session notices go only to their parent), agent CLI quirks, safety blocks stand.
- **`ui-ux-core`**: DSN-01.11, scroll-overlap audit at 360, 390, 414 and 1440 px in every theme, run by the reviewer.
- **`tracking-consent`**: LEG-03.10, automated consent banner check.
- **`containerize-shared-host`**: list running containers first, leave other projects untouched, use an alternate port from configuration.
- **`testing` domain**: Rust test files (`**/tests/**/*.rs`, `**/*_tests.rs`) now trigger the testing required reads.

## [1.1.0] - 2026-12-20

### Added
- **`mobile-nav-menu` guardrail (`design` pack, DSN-04.1 to DSN-04.16)**: standard hamburger menu with a morphing three-line icon, card panel with staggered links and backdrop, focus trap and return, position-preserving scroll lock, Escape/backdrop close, desktop auto-close, `inert` when closed, 44 px targets, reduced motion and a no-JavaScript fallback; framework-agnostic reference module plus React notes. Remediation prompt `47-mobile-nav-menu.md`.
- **`social-hub` guardrail (`design` pack, DSN-05.1 to DSN-05.15)**: floating contact and social dock of plain links (chat, social, phone, email) configured server-side, accessible names, 44 px targets, contrast-safe brand colors, no third-party widget scripts, never covering content, consent banners or the mobile menu. Remediation prompt `48-social-hub.md`.
- Both listed in the `design-baseline` router and as gate entries in `rule-catalog.json`.
- **`ai-crawlers-geo` guardrail (`growth` pack, SEO-02.1 to SEO-02.20)**: AI search and answer engine access and citability - per-class AI bot policy (search, training, user-triggered, scrapers), hard blocks for denied bots, bot identity verification and access log, AI referral channel, no cloaking or AI-directed manipulation, one entity, citable pages, `llms.txt` and Markdown alternates, RFC 9116 `security.txt`, IndexNow and honest off-site presence. Listed in `growth-baseline`; remediation prompt `49-ai-crawlers-geo.md`.
- **`rust-web-stack` guardrail (`ops` pack, OPS-05.1 to OPS-05.16)**: traps of a server-rendered Rust stack learned in production - Cargo feature unification (`serde_json` `arbitrary_precision` hangs `chromiumoxide`), SQLite table rebuilds that cascade-delete children inside sqlx migrations, offline query metadata, money without floats, strict CSP templates with the Alpine.js CSP build and vendored htmx, timeouts, Chromium in hardened containers. Listed in `hardening-baseline`; remediation prompt `50-rust-web-stack.md`.

### Changed
- **`phase-orchestration`**: new "Multi-agent orchestration" section - executor, model and effort per phase; base commit before phase 1 for write-set audits; contracts before parallel backend and visual work; orchestrator-prepared inputs with license and hash; approval gate (storyboard plus prototype) before expensive visual work; quota rule (no retry loop, one retry after the reported reset, move executor after two windows); resume conversations; unattended permissions as a recorded user choice; decisions in question rounds; heavy generated artifacts outside git; promote lessons only after a gate.

## [1.0.0] - 2026-12-14

### Added
- **Universal `AGENTS.md` & `templates/AGENTS.md`**: Compact, stack-agnostic operating standard, security invariants, verification pipeline, and skill router map.
- **Hybrid SDD + ODD (`adaptive-workflow`)**: Proportional triage gate (`Tier 0` Read-Only, `Tier 1` ODD Inline, `Tier 2` ODD Feature Spec via `templates/feature-spec.md`, `Tier 3` Full SDD) and guide `docs/odd-hybrid.md`.
- **82 Skills & 552 Checkable Controls**:
  - **27 Universal Skills** (`core` pack): lifecycle, discovery, brainstorming, grill-me, requirements, specification, architecture (`profiles.md`), planning, phase-orchestration, implementation, debugging, testing, review, release, containers on a shared host, memory protocol, and response protocol.
  - **45 Guardrail Skills in 9 Packs**: `legal` (9), `security` (13), `ops` (4), `quality` (2), `growth` (4), `integrations` (5), `mobile` (1), `desktop` (3), and `design` (4), with stable append-only control IDs (`docs/control-ids.txt`, `docs/control-catalog.md`).
  - **10 Third-Party Skills**: pinned and hash-verified in `skills-lock.json` and credited in `THIRD-PARTY-NOTICES.md` (`security-audit` + 9 specialized design/animation skills).
- **Deterministic Compliance Layer (`.agents/hooks/`)**: Zero-dependency Node.js ESM (`>= 20`) blocking `Read-Before-Write` domain gate (`gate-reads.mjs`, `track-reads.mjs`), 85 deterministic static rules across 10 domains (`audit-rules.mjs`, `rules/*.mjs`), 209-rule catalog (`rule-catalog.json`), `session-start.mjs`, and `node .agents/test-hooks.mjs`.
- **Cross-Platform Multi-Agent Installer (`.agents/install.mjs`)**: Idempotent Node.js installer wiring Claude Code, Gemini CLI / Antigravity, Cursor, `AGENTS.md`, and Git `pre-commit` (`--agents`, `--packs`, `--check`, `--uninstall`).
- **Bidirectional Hub-and-Spoke Sync (`.agents/sync.mjs`)**: `migrate`, `status --all`, 3-way `pull` (`.agents/skills-lock.json`, preserving local edits, project skills, `.agents/memory/`, `.agents/local/`, and `DESIGN.md`), `promote` with anti-leak guard (`leak-guard.mjs`), registry management (`register`, `unregister`, `prune`), cross-machine overrides (`AGENTS_HUB_PATH`, `AGENTS_REGISTRY_PATH`), and `node .agents/test-sync.mjs`.
- **Persistent Project Memory (`memory-protocol`)**: 3-layer anti-rot memory owned by each repo (`.agents/memory/MEMORY.md`, typed `topics/*.md`, gitignored `.agents/local/HANDOFF.md` and `MEMORY.local.md`), `pre-compact.mjs` flush hook, 7 hygiene rules in `rules/memory.mjs`, and `node .agents/test-memory.mjs`.
- **Remediation Prompts, Bash Tools & Templates**: 47 one-shot remediation prompts (`prompts/remediation/`, gitignored on install), Bash tooling (`scripts/install.sh`, `validate.sh`, `gen-catalog.sh`, `harvest.sh`, `third-party.sh`, `selftest.sh`, `audit/scan.sh`, `audit/red-green.sh`, `audit/skill-sync.sh`), 14 reusable templates (`templates/`), and documentation guides (`docs/`, `examples/`).

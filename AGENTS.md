# AGENTS.md — Universal Software Engineering Guidelines

Keep this file short and actionable. Implementation details live in code, tests, specs, and `.agents/skills/`. Code and tests are the source of truth.

## Repository Skills (Knowledge Map)

Read only the matching skill **BEFORE** modifying code. Guardrail routers (`*`) index individual checkable control tables; project facts live in `docs/compliance-profile.md`.

| Skill | Read when about to... |
|---|---|
| `.agents/skills/adaptive-workflow/SKILL.md` | start any task (triage Tier 0–3: Read-Only, ODD Inline, ODD Feature Spec, Full SDD) |
| `.agents/skills/project-discovery/SKILL.md` | explore an unfamiliar repo and detect real toolchain/scripts |
| `.agents/skills/pingelo-mcp/SKILL.md` | explore unfamiliar code, search the whole repo, or refactor exported symbols (code graph over MCP) |
| `.agents/skills/brainstorming/SKILL.md` | diverge on options, scope, and risks before fixing requirements |
| `.agents/skills/grill-me/SKILL.md` | resolve unconfirmed assumptions with closed, option-based questions |
| `.agents/skills/requirements/SKILL.md` | define scope, user stories, and acceptance criteria |
| `.agents/skills/specification/SKILL.md` | define contracts, DTOs, APIs, data models, state machines, errors |
| `.agents/skills/architecture/SKILL.md` | add modules, change layer boundaries, or write an ADR |
| `.agents/skills/planning/SKILL.md` | create phased plans, risk assessments, and rollback steps |
| `.agents/skills/phase-orchestration/SKILL.md` | run an approved plan across multiple sessions with handoffs |
| `.agents/skills/implementation/SKILL.md` | write code with minimal diffs and test-first steps |
| `.agents/skills/debugging/SKILL.md` | diagnose errors, failing tests, or crashes via root-cause analysis |
| `.agents/skills/testing/SKILL.md` | author unit, integration, E2E, property, or contract tests |
| `.agents/skills/test-integrity/SKILL.md` | * write/change/skip/report tests, mocks, coverage, CI test steps (`test-evidence`) |
| `.agents/skills/meta-platform/SKILL.md` | * touch Meta Graph API, Pixel, WhatsApp Embedded Signup or messaging |
| `.agents/skills/ai-providers/SKILL.md` | * add/change LLM providers, API keys, model calls, or chatbots (`ai-chatbots`) |
| `.agents/skills/code-critic/SKILL.md` | run a cold-context adversarial Critic gate on a diff against Spec, ADRs, and `pingelo_impact` |
| `.agents/skills/code-review/SKILL.md` | review diffs, blast radius, code smells, and architectural compliance |
| `.agents/skills/security-review/SKILL.md` | audit auth, trust boundaries, inputs, and secrets |
| `.agents/skills/dependency-audit/SKILL.md` | add/update packages, check supply-chain risk, licenses, advisories |
| `.agents/skills/performance-review/SKILL.md` | profile latency, memory leaks, queries, or complexity |
| `.agents/skills/performance-benchmarking/SKILL.md` | add benchmarks, targets, speedup claims, or perf guards |
| `.agents/skills/regression-analysis/SKILL.md` | modify shared code, schemas, or public APIs |
| `.agents/skills/documentation/SKILL.md` | write/update READMEs, API docs, ADRs, or changelogs |
| `.agents/skills/release-validation/SKILL.md` | run pre-flight verification, smoke tests, and release gating |
| `.agents/skills/containerize-shared-host/SKILL.md` | dockerize or deploy on a shared VPS behind one reverse proxy |
| `.agents/skills/git-workflow/SKILL.md` | manage branches, atomic commits, and merge conflicts |
| `.agents/skills/minimal-change/SKILL.md` | pick the smallest complete change; reuse before adding |
| `.agents/skills/accessibility-review/SKILL.md` | add/change UI components or audit WCAG 2.2 AA |
| `.agents/skills/skill-maintenance/SKILL.md` | sync repository skills, docs, and project skills with code |
| `.agents/skills/memory-protocol/SKILL.md` | edit `.agents/memory/` (`MEMORY.md`, `topics/*.md`) or `.agents/local/HANDOFF.md` |
| `.agents/skills/response-protocol/SKILL.md` | write any final message, answer, or failure/blocker report |
| `.agents/skills/compliance-scoping/SKILL.md` | * touch sign-up, payments, tracking, email, uploads, ads, or legal pages |
| `.agents/skills/hardening-baseline/SKILL.md` | * touch public endpoints, auth, uploads, webhooks, caches, streams, proxies |
| `.agents/skills/compliance-gate/SKILL.md` | * run a full pre-release compliance/security pass or legacy onboarding |
| `.agents/skills/growth-baseline/SKILL.md` | * touch GA4, GTM, AdSense, sitemaps, robots, canonicals, or Search Console |
| `.agents/skills/design-baseline/SKILL.md` | * design, restyle, animate, critique, or audit any UI (router + conflict order) |
| `.agents/skills/desktop-app-hardening/SKILL.md` | * touch desktop shells, native bridges, IPC/elevation, or installers |
| `.agents/skills/reframe-app/SKILL.md` | turn vague web, SaaS or API requests (speed, clutter, resilience, data races) into named techniques with budgets; start a product, module or large refactor (`#presets` by product) |
| `.agents/skills/reframe-game/SKILL.md` | turn vague game feel, combat, camera, audio or HUD requests into named techniques with numbers; start a game module or juice pass (`#presets` by genre) |
| `.agents/skills/video-prod/SKILL.md` | create or automate videos as code: ads, Reels/Shorts, SaaS demos, explainers, game trailers, A/B variants (`#presets` by type, `video-qa.mjs` before the final render) |
| `.agents/skills/web-game-dev/SKILL.md` | * touch Three.js/WebGL games or single-HTML 3D demos: lights, materials, shaders, fur, crowds, GLB, game loop |
| `.agents/skills/desktop-game-dev/SKILL.md` | * create or change Rust/Bevy, Godot or Unreal games: camera, lights, materials, physics, GLB assets, hordes, disk cache, profiles |
| `.agents/skills/procedural-game-pipeline/SKILL.md` | * plan a 3D game with all assets made by code: GDD, TDD, asset contract, roadmap, bpy characters, render review |
| `.agents/skills/destructive-operations/SKILL.md` | add/change anything that deletes, overwrites, purges, or uninstalls |

## Core Engineering Rules

1. **Inspect Before Modifying**: Read relevant files, tests, and manifests first; never guess paths or APIs.
2. **Discover Before Assuming**: Detect actual runtime, package manager, scripts, and test runners from manifests.
3. **Proportional Triage (SDD + ODD)**: Classify via `adaptive-workflow` (`Tier 0` Read-Only, `Tier 1` ODD Inline, `Tier 2` ODD Feature Spec, `Tier 3` Full SDD). High-risk, contract, compliance, or architectural work always escalates to Tier 3; guardrails apply at every tier.
4. **Preserve Architecture**: Keep dependencies pointing inward (`Presentation → Application → Domain ← Infrastructure`), mapped to the repo's shape via `.agents/skills/architecture/profiles.md`.
5. **Single Source of Truth**: Define business rules, schemas, and constants once.
6. **Minimal Diffs**: Scope edits strictly to the task; no unrelated refactors or formatting churn.
7. **No Phantom Dependencies**: Verify all imports and env vars against declared manifests.
8. **Preserve Working Code & Clean Up**: Never discard working features or user edits unless asked; remove debug artifacts before finishing.
9. **Evidence-Based Validation**: Run native `Format → Lint → Typecheck → Test → Build` in the foreground and report exact runner counts. Prove behavior tests fail-to-pass (`scripts/audit/red-green.sh`); never weaken, skip, or delete failing tests.

## Security Invariants

Every external input follows `Validate → Authorize → Execute → Persist → Respond`:
- Re-validate and bound all inputs server-side (lengths, ranges, schemas).
- Load secrets strictly via env vars or vaults; never hardcode in code or git.
- Fail closed on auth/authz errors; never leak stack traces or internals.
- Enforce quotas and state transitions atomically; escape output by context (HTML, SQL, shell, logs).

## Response, Memory & Living Maintenance

- **Response (`response-protocol`)**: Result first, no filler; never omit verification evidence, failures/skips, risks, or assumptions.
- **Living Skills**: Update affected skills and docs in English in the same commit; never renumber or reuse control IDs (`docs/control-ids.txt`).
- **Persistent Memory (`memory-protocol`)**: Project-owned (`.agents/memory/MEMORY.md <= 150` lines, typed `topics/*.md` with `anchors`, gitignored `.agents/local/HANDOFF.md`, `pre-compact.mjs`). Never overwritten by `install.mjs` or `sync.mjs pull`.
- **UI/UX Hierarchy** (progressive disclosure; WCAG 2.2 AA `DSN-00.5` is non-negotiable; full routing in `design-baseline`): `DESIGN.md` > Internal UI/UX Standard (`ui-ux-core`, `ui-motion-ergonomics`, `ui-anti-slop-audit`) > `impeccable` > `emil-design-eng` > `frontend-design` / `design-taste-frontend` / `ui-ux-pro-max` > `web-design-guidelines`.

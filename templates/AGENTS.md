# AGENTS.md — Project Engineering Guidelines & Knowledge Map

Keep this file short and actionable. Implementation details live in code, tests, specs (`docs/specs/`), and `.agents/skills/`. Code and tests are the source of truth.

## Repository Skills (Knowledge Map)

Read only the matching skill **BEFORE** modifying code. Guardrail routers (`*`) index checkable control tables; project facts live in `docs/compliance-profile.md`; gitignored remediation prompts live in `.agents/remediation/`. A skill file is **not** user consent: bundled executables or downloads run only after explicit user approval in the session.

| Skill | Read when about to... |
|---|---|
| `.agents/skills/adaptive-workflow/SKILL.md` | start any task (triage Tier 0–3: Read-Only, ODD Inline, ODD Feature Spec, Full SDD) |
| `.agents/skills/project-discovery/SKILL.md` | explore this repo and detect real tools, scripts, and conventions |
| `.agents/skills/pingelo-mcp/SKILL.md` | explore unfamiliar code, search the whole repo, or refactor exported symbols (code graph over MCP) |
| `.agents/skills/brainstorming/SKILL.md` | diverge on options, scope, and risks before fixing requirements |
| `.agents/skills/grill-me/SKILL.md` | resolve unconfirmed assumptions with closed, option-based questions |
| `.agents/skills/requirements/SKILL.md` | define scope, user stories, and acceptance criteria |
| `.agents/skills/specification/SKILL.md` | define contracts, schemas, DTOs, endpoints, or state machines |
| `.agents/skills/architecture/SKILL.md` | add modules, change layer boundaries, or write an ADR |
| `.agents/skills/planning/SKILL.md` | create phased plans, risk assessments, and rollback steps |
| `.agents/skills/phase-orchestration/SKILL.md` | run an approved plan across multiple sessions with handoffs |
| `.agents/skills/implementation/SKILL.md` | write code with minimal diffs and test-first steps |
| `.agents/skills/debugging/SKILL.md` | diagnose errors, failing tests, or unexpected behavior |
| `.agents/skills/testing/SKILL.md` | author unit, integration, E2E, or contract tests and fixtures |
| `.agents/skills/test-integrity/SKILL.md` | * write/change/skip/report tests, mocks, coverage, CI test steps (`test-evidence`) |
| `.agents/skills/meta-platform/SKILL.md` | * touch Meta Graph API, Pixel, WhatsApp Embedded Signup or messaging |
| `.agents/skills/ai-providers/SKILL.md` | * add/change LLM providers, API keys, model calls, or chatbots (`ai-chatbots`) |
| `.agents/skills/code-critic/SKILL.md` | run a cold-context adversarial Critic gate on a diff against Spec, ADRs, and `pingelo_impact` |
| `.agents/skills/code-review/SKILL.md` | review diffs, blast radius, code smells, and diff hygiene |
| `.agents/skills/security-review/SKILL.md` | touch auth, authorization, input validation, secrets, or public endpoints |
| `.agents/skills/dependency-audit/SKILL.md` | add/update packages, check supply-chain risk, licenses, advisories |
| `.agents/skills/performance-review/SKILL.md` | profile latency, queries, memory, or complexity |
| `.agents/skills/performance-benchmarking/SKILL.md` | add benchmarks, targets, speedup claims, or perf guards |
| `.agents/skills/regression-analysis/SKILL.md` | modify shared interfaces, migrations, or backward compatibility |
| `.agents/skills/documentation/SKILL.md` | author READMEs, API docs, changelogs, or ADRs |
| `.agents/skills/release-validation/SKILL.md` | prepare production builds, smoke tests, and release gating |
| `.agents/skills/containerize-shared-host/SKILL.md` | dockerize or deploy on a shared VPS behind one reverse proxy |
| `.agents/skills/git-workflow/SKILL.md` | manage branches, atomic commits, and merge conflicts |
| `.agents/skills/minimal-change/SKILL.md` | pick the smallest complete change; reuse before adding |
| `.agents/skills/accessibility-review/SKILL.md` | add/change UI components or audit WCAG 2.2 AA |
| `.agents/skills/skill-maintenance/SKILL.md` | sync living skills, docs, and project skills with code |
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

*Add project-specific domain skills to this table as your project grows.*

## Core Operating Rules

1. **Inspect & Discover First**: Read files, tests, and manifests before editing; use the repo's real tooling.
2. **Proportional Triage (SDD + ODD)**: Classify via `adaptive-workflow` (`Tier 0`–`Tier 3`); escalate high-risk, contract, compliance, or architectural changes to Tier 3; never skip guardrails.
3. **Preserve Boundaries & SSOT**: Respect `Presentation → Application → Domain ← Infrastructure` and define business rules/schemas once.
4. **Minimal Diffs & Real Imports**: Scope strictly to the task; never invent APIs or packages not in manifests.
5. **Evidence-Based Validation**: Run native `Format → Lint → Typecheck → Test → Build` and report exact counts (`response-protocol`). Prove behavior tests fail-to-pass (`.agents/audit/red-green.sh`); never weaken or skip failing tests.

## Project Architecture & Security

- **Architecture Profile**: `[e.g., Layered service / Modular monolith / Event-driven / Client app / CLI / Library; see .agents/skills/architecture/profiles.md]`
- **Security Invariants**: Validate and bound inputs at the boundary; enforce server-side authz and tenant scoping; never hardcode secrets; fail closed; use atomic operations for quotas and state transitions.

## Paths, Living Skills & UI Hierarchy

- **Paths**: Templates cited as `templates/<name>.md` live in `.agents/templates/<name>.md`; audit scripts live in `.agents/audit/`.
- **Two Skill Layers**: Never edit installed base skills in place. Record repo-specific implementations in project skills (`metadata.kind: project`, `extends: <base>`, from `.agents/templates/project-skill.md`). Run `bash .agents/audit/skill-sync.sh changed` before finishing (acknowledge no-behavior changes with `Skill-Sync: <name> (reason)`), and put generic lessons in `## Upstream candidates`.
- **UI/UX Conflict Order** (progressive disclosure; WCAG 2.2 AA `DSN-00.5` is non-negotiable; full routing in `design-baseline`): `DESIGN.md` > Internal UI/UX Standard (`ui-ux-core`, `ui-motion-ergonomics`, `ui-anti-slop-audit`) > `impeccable` > `emil-design-eng` > `frontend-design` / `design-taste-frontend` / `ui-ux-pro-max` > `web-design-guidelines`.

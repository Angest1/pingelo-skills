# pingelo-skills

> **Engineering skills, `AGENTS.md` operating rules, and a deterministic compliance harness for AI coding agents.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Methodology: Hybrid SDD + ODD](https://img.shields.io/badge/Methodology-Hybrid%20SDD%20%2B%20ODD-green.svg)](docs/odd-hybrid.md)
[![Stack Agnostic](https://img.shields.io/badge/Universal%20skills-stack%20agnostic-orange.svg)](docs/agnosticism-audit.md)

`pingelo-skills` gives AI coding agents (**Claude Code**, **Gemini CLI / Antigravity**, **Cursor**) and human engineers a repeatable way to inspect, specify, build, test, and verify software — without spec theater on small changes or skipped guardrails on risky ones.

New here? Read the full walkthrough in [`docs/getting-started.md`](docs/getting-started.md).

---

## What It Does

- **Proportional Workflow (Hybrid SDD + ODD)** — Every task enters through `adaptive-workflow`, routing read-only questions and small changes to lightweight inline flows while escalating schema, API, auth, payments, legal, or architectural work to Full SDD ([`docs/odd-hybrid.md`](docs/odd-hybrid.md)).
- **95 Skills & 757 Checkable Controls** — **31 Universal Skills** (stack-agnostic engineering procedures), **53 Guardrail Skills** across 10 domain packs (with stable IDs, detection, and fix recipes), **10 third-party skills** and **1 generated package**, both pinned in [`skills-lock.json`](skills-lock.json).
- **Deterministic Compliance Hooks (`.agents/hooks/`)** — Zero-dependency Node.js (`>= 20`) hooks that turn advisory skills into blocking checks: a `Read-Before-Write` domain gate, **85 static audit rules** across 10 domains, and Git `pre-commit` enforcement.
- **Persistent Project Memory** — A 3-layer anti-rot memory system owned by each repo (`.agents/memory/MEMORY.md`, typed `topics/*.md`, and gitignored `.agents/local/HANDOFF.md`) with pre-compaction flush (`pre-compact.mjs`) and 7 automated hygiene rules.
- **Bidirectional Hub-and-Spoke Sync** — Keep multiple repositories updated from one hub with 3-way `pull` (never overwriting local customizations or project skills), `promote` generic improvements back with anti-leak checks, and track project-specific adaptations as living skills ([`docs/living-skills.md`](docs/living-skills.md)).
- **Audits, Remediation & Templates** — **57 one-shot remediation prompts** ([`prompts/remediation/`](prompts/remediation/README.md), gitignored on install), a heuristic scanner (`scripts/audit/scan.sh`), fail-to-pass test proof (`scripts/audit/red-green.sh`), isolated phase verification (`scripts/audit/verify-phase.sh`), targeted mutation batches (`scripts/audit/mutate-batch.py`), and **14 templates** (`templates/`).

---

## Quick Start

Requires **Node.js `>= 20`** (Windows, WSL2, macOS, Linux).

```bash
# 1. Clone the hub once
git clone <this-repo-url> ~/src/pingelo-skills

# 2. Install skills, hooks, sync CLI, and agent wiring into a project
node ~/src/pingelo-skills/.agents/install.mjs ./my-project --agents=all

# 3. Verify the installation
node ~/src/pingelo-skills/.agents/install.mjs ./my-project --check
```

Options: `--packs=core,legal,security,ops,quality` (filter packs), `--agents=claude,gemini,cursor,git`, or `--uninstall` (removes only managed blocks and hooks).  
Bash alternative (Git Bash / WSL / macOS / Linux): `bash ~/src/pingelo-skills/scripts/install.sh --target . --agents-md --mirror claude` (add `--remediation` for brownfield audits).

**New app, game or video from zero** (skills, `references/` and hooks are active from the first turn):

```bash
mkdir my-project && cd my-project && git init
node ~/src/pingelo-skills/.agents/install.mjs . --agents=all
```

Then start with `/reframe-app`, `/reframe-game` or `/video-prod` and the closest preset. The read gate asks for the one that owns the file, once per session, before a new product, gameplay or video file or an edit of 25 or more new or modified lines. Each file has one owner, checked in this order: video specs, compositions and render scripts go to [`video-prod`](.agents/skills/video-prod/SKILL.md), gameplay to [`reframe-game`](.agents/skills/reframe-game/SKILL.md), web, SaaS and backend code to [`reframe-app`](.agents/skills/reframe-app/SKILL.md). Smaller edits, tests, docs and other projects are not affected.

Before the final render of a video (needs FFmpeg; exit 0 pass or warning, 1 fail, 2 wrong input, 3 FFmpeg missing):

```bash
node .agents/skills/video-prod/scripts/video-qa.mjs --input draft.mp4 --format 9:16 --out-sheet contact-sheet.png --target-lufs -14 --json
```

| Variable | Effect |
|---|---|
| `PINGELO_APP_REFRAME_MODE`, `PINGELO_GAME_REFRAME_MODE`, `PINGELO_VIDEO_PROD_MODE` | `block` (default), `warn` (inform only) or `off` |
| `PINGELO_APP_REFRAME_MIN_LINES`, `PINGELO_GAME_REFRAME_MIN_LINES`, `PINGELO_VIDEO_PROD_MIN_LINES` | lines that make an edit large (default `25`) |
| `PINGELO_SKIP_REFRAME_APP=1`, `PINGELO_SKIP_REFRAME_GAME=1`, `PINGELO_SKIP_VIDEO_PROD=1` | explicit bypass |

---

## How the Workflow Works

Every request is triaged by [`adaptive-workflow`](.agents/skills/adaptive-workflow/SKILL.md) before any file is edited:

| Tier | Mode | When it applies | What the agent does |
|---|---|---|---|
| **Tier 0** | Read-Only | Questions, diagnoses, reviews | Inspects and answers; zero file writes. |
| **Tier 1** | ODD Inline | Small fix where prompt + `git diff` explain everything | Minimal diff + fail-to-pass test + verification. |
| **Tier 2** | ODD Feature Spec | Multi-file change with no high-risk triggers | One living `feature-spec.md` (verbatim request + delta updates) + tests. |
| **Tier 3** | Full SDD | Schema, public API, auth/tenant/payments/secrets, legal/privacy, or architecture | Full chain: discovery → requirements → spec → architecture → plan → phases. |

Guardrails remain active across all tiers, and verification always requires real command output (`format → lint → typecheck → test → build`).

---

## Day-to-Day Commands

```bash
# Sync across projects (Hub-and-Spoke)
node ~/src/pingelo-skills/.agents/sync.mjs migrate ./legacy-project --agents=all
node ~/src/pingelo-skills/.agents/sync.mjs status --all
node .agents/sync.mjs pull                          # 3-way pull (or --all from hub)
node .agents/sync.mjs promote --include-local --pr  # promote agnostic improvements

# Deterministic static audit & coverage
node .agents/hooks/audit-rules.mjs --changed
node .agents/hooks/audit-rules.mjs --all --strict
node .agents/hooks/audit-rules.mjs --coverage

# Autonomous execution, smart terminal wrapper, telemetry & micro-evals
node scripts/pingelo-run.mjs --plan templates/plan.example.json --dry-run
node scripts/pingelo-exec.mjs -- pnpm test
node scripts/metrics-summary.mjs
node scripts/eval-runner.mjs

# Living project skills & upstream harvesting
bash .agents/audit/skill-sync.sh changed
scripts/harvest.sh ../project-a ../project-b
```

Cross-machine override: set `AGENTS_HUB_PATH` (hub path) or `AGENTS_REGISTRY_PATH` (registry path). Hook messages are in English; set `PINGELO_LANG=es` for Spanish.

---

## Skills & Packs

- **31 Universal Skills** — Stack-agnostic procedures from discovery and specs to debugging, testing, review, memory, and release.
- **53 Guardrail Skills in 10 Packs** — `legal` (9), `security` (13 + 1 third-party), `ops` (6), `quality` (2), `growth` (5), `integrations` (5), `mobile` (1), `desktop` (3), `design` (6 + 9 third-party), and `games` (3 + the universal `reframe-game`). Full control list in [`docs/control-catalog.md`](docs/control-catalog.md).
- **10 Third-Party Skills** — Vendored and hash-verified via [`skills-lock.json`](skills-lock.json) and credited in [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
- **1 Generated Package** — [`pingelo-mcp`](.agents/skills/pingelo-mcp/SKILL.md) (skill + guard hook), written by `scripts/vendor-pingelo-mcp.mjs` and pinned in the same lock. See [`docs/pingelo-mcp-integration.md`](docs/pingelo-mcp-integration.md).

<details>
<summary><strong>Browse all 31 Universal Skills & 12 Guardrail Routers</strong></summary>

### Universal Skills (31)

| Skill | Read when you are about to... |
|---|---|
| [`adaptive-workflow`](.agents/skills/adaptive-workflow/SKILL.md) | triage any task into Tier 0–3 before creating specs or editing code |
| [`project-discovery`](.agents/skills/project-discovery/SKILL.md) | detect stack, build tools, scripts, and conventions in an unfamiliar repo |
| [`pingelo-mcp`](.agents/skills/pingelo-mcp/SKILL.md) | explore code through the pingelo graph over MCP before searching the whole repository (generated package) |
| [`brainstorming`](.agents/skills/brainstorming/SKILL.md) | explore alternatives, scope, and risks before fixing requirements |
| [`grill-me`](.agents/skills/grill-me/SKILL.md) | resolve unconfirmed assumptions with closed, option-based questions |
| [`requirements`](.agents/skills/requirements/SKILL.md) | define scope, user stories, and acceptance criteria |
| [`specification`](.agents/skills/specification/SKILL.md) | define formal contracts, DTOs, endpoints, data models, and error semantics |
| [`architecture`](.agents/skills/architecture/SKILL.md) | introduce modules, define layer boundaries, or write an ADR |
| [`planning`](.agents/skills/planning/SKILL.md) | create phased implementation plans, risk assessments, and rollback steps |
| [`phase-orchestration`](.agents/skills/phase-orchestration/SKILL.md) | execute an approved plan across multiple agent sessions with handoffs |
| [`implementation`](.agents/skills/implementation/SKILL.md) | write clean, modular code with minimal diffs and test-first steps |
| [`debugging`](.agents/skills/debugging/SKILL.md) | diagnose bugs, crashes, or failing tests via root-cause analysis |
| [`testing`](.agents/skills/testing/SKILL.md) | design and implement unit, integration, E2E, or contract tests |
| [`code-critic`](.agents/skills/code-critic/SKILL.md) | run a cold-context adversarial Critic gate on a diff against Spec, ADRs, and `pingelo_impact` |
| [`code-review`](.agents/skills/code-review/SKILL.md) | review diffs, blast radius, code smells, and architectural compliance |
| [`security-review`](.agents/skills/security-review/SKILL.md) | audit trust boundaries, auth, inputs, and secrets |
| [`dependency-audit`](.agents/skills/dependency-audit/SKILL.md) | evaluate new libraries, supply-chain risk, licenses, and advisories |
| [`performance-review`](.agents/skills/performance-review/SKILL.md) | profile latency, memory leaks, queries, and algorithmic complexity |
| [`performance-benchmarking`](.agents/skills/performance-benchmarking/SKILL.md) | build reproducible benchmarks and guard performance budgets |
| [`regression-analysis`](.agents/skills/regression-analysis/SKILL.md) | verify backward compatibility on shared code, APIs, or schemas |
| [`documentation`](.agents/skills/documentation/SKILL.md) | write or update READMEs, API docs, ADRs, and changelogs |
| [`release-validation`](.agents/skills/release-validation/SKILL.md) | run pre-flight checks, smoke tests, and release gating |
| [`containerize-shared-host`](.agents/skills/containerize-shared-host/SKILL.md) | dockerize an app for a shared VPS behind one reverse proxy |
| [`git-workflow`](.agents/skills/git-workflow/SKILL.md) | manage branches, atomic commits, and merge conflicts |
| [`minimal-change`](.agents/skills/minimal-change/SKILL.md) | pick the smallest complete change and avoid speculative code |
| [`accessibility-review`](.agents/skills/accessibility-review/SKILL.md) | audit UI components and visual states against WCAG 2.2 AA |
| [`skill-maintenance`](.agents/skills/skill-maintenance/SKILL.md) | keep repository skills and `AGENTS.md` in sync with code |
| [`memory-protocol`](.agents/skills/memory-protocol/SKILL.md) | manage `.agents/memory/` topics, `HANDOFF.md`, and pre-compaction flushes |
| [`response-protocol`](.agents/skills/response-protocol/SKILL.md) | shape final replies: result first, real evidence, no filler |
| [`video-prod`](.agents/skills/video-prod/SKILL.md) | produce videos as code, audio first and headless, with format presets and deterministic QA |
| [`reframe-app`](.agents/skills/reframe-app/SKILL.md) | turn vague web, SaaS or API requests into named techniques with budgets and contracts; product presets included |
| [`reframe-game`](.agents/skills/reframe-game/SKILL.md) | turn vague game feel, combat, camera, audio or HUD requests into named techniques with starting numbers; genre presets included (pack `games`) |

### Guardrail Routers (Always in `AGENTS.md`)

| Router | Covers |
|---|---|
| [`compliance-scoping`](.agents/skills/compliance-scoping/SKILL.md) | legal & privacy guardrails (sign-up, age gate, consent, email, billing, DMCA, privacy) |
| [`hardening-baseline`](.agents/skills/hardening-baseline/SKILL.md) | security guardrails (secrets, rate limits, inputs, auth, headers, tenant isolation, uploads, payments) |
| [`compliance-gate`](.agents/skills/compliance-gate/SKILL.md) | full pre-release compliance pass, ops, containers, monitoring, and incident readiness |
| [`test-integrity`](.agents/skills/test-integrity/SKILL.md) | honest fail-to-pass tests and auditable test evidence (`test-evidence`) |
| [`meta-platform`](.agents/skills/meta-platform/SKILL.md) | Meta Graph API, Pixel, WhatsApp Embedded Signup, and WhatsApp Cloud API messaging |
| [`ai-providers`](.agents/skills/ai-providers/SKILL.md) | LLM providers, API keys, data privacy, cost caps, and AI chatbots (`ai-chatbots`) |
| [`growth-baseline`](.agents/skills/growth-baseline/SKILL.md) | Google Analytics, Tag Manager, AdSense, and Search Console / SEO |
| [`design-baseline`](.agents/skills/design-baseline/SKILL.md) | UI/UX core, motion ergonomics, anti-slop audit, and third-party design skills |
| [`desktop-app-hardening`](.agents/skills/desktop-app-hardening/SKILL.md) | desktop shells, native bridges, privileged IPC, and desktop releases |
| [`web-game-dev`](.agents/skills/web-game-dev/SKILL.md) | Three.js / WebGL games: measured light contrast, materials, occlusion, Blender assets, fixed clock, GPU memory; asset-free photorealistic scenes and single-HTML prototypes |
| [`desktop-game-dev`](.agents/skills/desktop-game-dev/SKILL.md) | Rust / Bevy games: headless simulation, HDR camera, Bevy-readable GLBs, versioned asset cache; Godot 4.8 and Unreal Engine 5.x baselines |
| [`procedural-game-pipeline`](.agents/skills/procedural-game-pipeline/SKILL.md) | 3D games made only from code: game documents, asset contract, organic characters, bounded visual review with user approval; works with both engine skills |
| [`destructive-operations`](.agents/skills/destructive-operations/SKILL.md) | safe-by-construction deletes, overwrites, purges, and uninstalls |

</details>

---

## Repository Layout

```text
pingelo-skills/
├── AGENTS.md                  # Universal agent rules and skill router map
├── .agents/
│   ├── install.mjs            # Cross-platform installer (Claude, Gemini, Cursor, Git)
│   ├── sync.mjs               # Hub-and-Spoke sync CLI (migrate, status, pull, promote)
│   ├── hooks/                 # Blocking Read-Before-Write gate + 85 static rules + pre-compact
│   ├── skills/                # 95 skills (31 universal, 53 guardrail, 10 third-party, 1 generated)
│   └── test-*.mjs             # Automated node:test suites (hooks, memory, sync)
├── prompts/remediation/       # 57 one-shot audit & fix prompts for existing repos
├── scripts/                   # Bash installer, validate.sh, scan.sh, red-green.sh, skill-sync.sh, harvest.sh
├── templates/                 # 14 SDD, ODD, compliance, and project-skill templates
├── docs/                      # Guides, methodology, control catalog, and checklists
└── examples/                  # Greenfield walkthrough and project-skill overlay example
```

---

## Documentation

| Guide | What it covers |
|---|---|
| [`docs/getting-started.md`](docs/getting-started.md) | Install, daily loop, CI setup, updates, and troubleshooting |
| [`docs/odd-hybrid.md`](docs/odd-hybrid.md) | Hybrid SDD + ODD triage tiers, Diff Test, and delta specs |
| [`docs/sdd.md`](docs/sdd.md) | Full Specification-Driven Development methodology |
| [`docs/living-skills.md`](docs/living-skills.md) | Project skills, `skill-sync.sh`, and promoting lessons upstream |
| [`docs/guardrail-skills.md`](docs/guardrail-skills.md) | Guardrail anatomy, control IDs, severity levels, and routers |
| [`docs/control-catalog.md`](docs/control-catalog.md) | Generated index of all 797 guardrail controls |
| [`docs/distribution.md`](docs/distribution.md) | Managing installations and updates across multiple repos |
| [`prompts/remediation/README.md`](prompts/remediation/README.md) | Running one-shot remediation prompts on brownfield projects |
| [`docs/philosophy.md`](docs/philosophy.md) | Design principles, [`architecture`](docs/architecture.md), [`adoption`](docs/adoption.md), [`skill-authoring`](docs/skill-authoring.md), [`agnosticism-audit`](docs/agnosticism-audit.md), and [`legal-ops-checklist`](docs/legal-ops-checklist.md) |
| [`examples/walkthrough-new-project.md`](examples/walkthrough-new-project.md) | End-to-end greenfield walkthrough and [`overlay-ads.md`](examples/overlay-ads.md) project-skill example |

---

## Contributing & License

Run the local verification suite before opening a PR:

```bash
node .agents/test-hooks.mjs
node .agents/test-memory.mjs
node .agents/test-sync.mjs
node .agents/test-guards.mjs
node .agents/test-pingelo-guard.mjs
node .agents/test-reframe-game.mjs
node .agents/test-reframe-app.mjs
node .agents/test-video-prod.mjs
node .agents/test-video-qa.mjs         # its two real-video tests need ffmpeg in PATH
node .agents/test-detect-profile.mjs
node .agents/test-command-security.mjs
node .agents/test-autonomous-run.mjs
node .agents/test-pingelo-exec.mjs
node .agents/test-friction-fixes.mjs
node scripts/eval-runner.mjs
node .agents/hooks/audit-rules.mjs --coverage
node .agents/hooks/audit-rules.mjs --check-skills
bash scripts/validate.sh
```

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Licensed under the [MIT License](LICENSE).

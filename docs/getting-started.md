# Getting Started: Making It Work

The practical guide: what to install, in which order, what the agent does every day, how projects stay in sync with the library, and the reference for every command. Concepts behind it: `docs/living-skills.md` (model), `docs/guardrail-skills.md` (skill kinds), `docs/sdd.md` (lifecycle), `docs/odd-hybrid.md` (proportional triage).

## 1. The idea in one picture

```text
 library (this repo)                          your project
 -------------------                          -------------------------------------------
 31 universal skills   --- install.sh --->    .agents/skills/<base skills>     (never edit in place)
 guardrail skills (45)                        .agents/audit/  scan.sh, skill-sync.sh, red-green.sh
 prompts, templates                           .agents/remediation/  (gitignored one-shot prompts)
 scanner and tools                            AGENTS.md  (routes the agent to the right skill)
        ^                                              |
        |                                              v
        +-- harvest.sh <--- "Upstream candidates" --- .agents/skills/<project skills>  (how THIS repo does it)
```

Base skills say what must be true. Project skills record how this repository does it, with a control coverage table against the base. Lessons flow back to the library.

## 2. Prerequisites

- **Recommended (cross-platform)**: **Node.js `>= 20`** and `git` (Windows, WSL2, macOS, Linux) for `.agents/install.mjs`, `.agents/sync.mjs`, and deterministic `.agents/hooks/`.
- **Bash alternative**: `git` and `bash` (Git Bash or WSL on Windows) for `scripts/install.sh` and `scripts/audit/*.sh`.
- Nothing else is required: both the Node.js hooks and the Bash scanners are zero-dependency. Optional, used when present: `gitleaks` or `trufflehog` (secrets), a mutation tool for your stack (`test-integrity`), `trivy` (images).
- Clone the library once, anywhere: `git clone <library-url> ~/src/pingelo-skills`. Every command below runs from the project (or with a target path).

## 3. Choose packs

| Pack | Contains | Install |
|---|---|---|
| `core` | 29 universal procedure skills (adaptive workflow triage, discovery, brainstorming, grill-me, requirements, specification, architecture, planning, phase orchestration, implementation, testing, review, release, git, skill maintenance, memory protocol, shared-host containers, `reframe-app`, `video-prod`...) | default |
| `legal` | 9 skills: scoping router, age gate, third-party privacy, tracking consent, email, billing disclosure, IP and DMCA, privacy program, legal pages | default |
| `security` | 13 skills + the third-party `security-audit`: secrets, rate limiting, input, auth, web hardening, tenant isolation, endpoints, storage, logging, cache and SSE, payments, supply chain, baseline router | default |
| `ops` | 4 skills: container and VPS hardening (including origin lockdown behind a CDN), monitoring and incident response, destructive operations, compliance gate | default |
| `quality` | 2 skills: `test-integrity` (honest tests, fail-to-pass proof) and `test-evidence` (traceability, reports, release evidence) | default |
| `growth` | 4 skills: Google Analytics, AdSense, SEO and Search Console, baseline router | only if the project has analytics, ads or public pages meant to rank |
| `integrations` | 5 skills: Meta platform, WhatsApp Embedded Signup, WhatsApp messaging, AI providers, chatbots | only if the project uses Meta, WhatsApp or LLM providers |
| `mobile` | 1 skill: Android hardening | only for Android apps |
| `desktop` | 3 skills: desktop app hardening router, local privilege and IPC, desktop release | only for desktop apps |
| `games` | 4 skills: `web-game-dev` (Three.js) and `desktop-game-dev` (Rust and Bevy, Godot 4.8, Unreal Engine 5.x), with a shared headless Blender script, and `procedural-game-pipeline` (planning and assets made by code), plus the universal `reframe-game` (game feel vocabulary, starting numbers and genre presets) | only for games; use `--skills` to install one of them |
| `design` | 4 skills (router + `ui-ux-core`, `ui-motion-ergonomics`, `ui-anti-slop-audit`) plus 9 third-party design skills (`THIRD-PARTY-NOTICES.md`) | only for projects with a user interface |

Install conditional packs only when the feature exists: the compliance profile (section 5) says which. `--packs all` installs everything.

When packs are too coarse, name skills: `--skills a,b,c` installs exactly those (add `--packs` to combine), `--exclude x,y` removes some. Unknown names fail. The selection is recorded in `.agents/pingelo.lock` and reused when the installer runs again without selection options.

## 4. New project (greenfield)

**Recommended (Node.js `>= 20`, includes deterministic hooks + Hub-and-Spoke sync):**

```bash
mkdir my-project && cd my-project && git init
node ~/src/pingelo-skills/.agents/install.mjs . --agents=all
node ~/src/pingelo-skills/.agents/install.mjs . --check
```

### Are the installed files committed?

Not by default. The installer lists what it creates in `.git/info/exclude`, which is local to your clone, and leaves the project's `.gitignore` alone.

| Flag | Effect |
|---|---|
| `--local` (default) | Workflow files stay out of git. Run the installer again after `git init` or a fresh clone. |
| `--versioned` | Files are committed with the project; only session state goes to `.gitignore`. |

The choice is remembered in the clone (`git config pingelo.versioned`), and a project that already tracks `.agents/` stays versioned. Files that existed before the install are not excluded, and tracked files are only reported: stop tracking them with `git rm -r --cached <path>`. In local mode, git-based checks such as `audit-rules.mjs --changed` do not see the excluded files.

Options: `--packs=core,legal,security,ops,quality`, `--agents=claude,gemini,cursor,git`, or `--uninstall`.

**Bash alternative (`scripts/install.sh`):**

```bash
bash ~/src/pingelo-skills/scripts/install.sh --target . --agents-md --mirror claude
# add --packs core,legal,security,ops,quality,growth,integrations,mobile,desktop,design,games (or all) to change the selection
```

What this does: copies the selected skills to `.agents/skills/`, the tools to `.agents/audit/`, the templates to `.agents/templates/`, writes `.agents/pingelo.lock` (versions and hashes), creates `AGENTS.md` with routing rows **only for installed skills**, mirrors installed base skills and the project's own skills to `.claude/skills/` for Claude Code, and adds a `.gitattributes` line that keeps scripts LF on Windows.

Then:

1. Open `AGENTS.md` and fill the project sections (stack, commands, boundaries). If your agent does not read `AGENTS.md` natively, point it there (for example a one-line `CLAUDE.md` that imports it with `@AGENTS.md`; confirm in your agent's documentation).
2. Create `docs/compliance-profile.md` from `.agents/templates/compliance-profile.md`: audience, countries, features. Ask the agent to run `compliance-scoping`; it decides which guardrails apply.
3. Follow the SDD lifecycle for each feature (`docs/sdd.md`): discovery, brainstorming and grill-me (new products or large features), requirements, specification, architecture, plan, phase orchestration (multi-session builds), implementation, validation.
4. While building, apply the daily loop (section 7). When a feature covered by a base skill is built, create its project skill (section 8).

## 5. Existing project (brownfield)

```bash
cd my-existing-project
bash ~/src/pingelo-skills/scripts/install.sh --target . --agents-md --remediation --mirror claude
```

1. If the project already has an `AGENTS.md`, it is not touched; merge the rows of `.agents/AGENTS.routing.md` into it.
2. Start a fresh agent session and paste `.agents/remediation/00-run-all.md`. It builds `docs/compliance-profile.md` (asking at most 8 closed questions) and gives the run order. Run each following prompt in its own fresh session; reports go to `.agents/remediation-reports/` (gitignored: they contain vulnerability details).
3. The prompts analyze first, report, then apply minimal fixes and verify. Review diffs; do the "Human actions required" yourself (key rotation at providers, registrations, counsel review, provider dashboards).
4. If the project has its own skills, run `30-reconcile-overlays.md`: it links them to the base and fills the control coverage tables (documentation only).
5. Re-run the relevant prompt after major changes, and `11-full-security-audit.md` at the end.

## 6. Project that already has its own skills (the origin repository)

Install as above. Project skills are left untouched, and base skills with the same name are skipped unless `--force` is used. Then run `30-reconcile-overlays.md`. See `docs/adoption.md`, scenario C.

## 7. The daily loop for agents

This is what the `AGENTS.md` rules make an agent do on every task:

1. Read `AGENTS.md` and run the entry triage gate (`.agents/skills/adaptive-workflow/SKILL.md`: Tier 0 Read-Only, Tier 1 ODD Inline, Tier 2 Feature Spec, or Tier 3 Full SDD); open the router skill for every domain being touched (for example `hardening-baseline` for a new endpoint, `test-integrity` before writing tests, `meta-platform` for Meta code).
2. Match documentation ceremony to the classified tier: inline diff for Tier 1, single living `feature-spec.md` (verbatim request + delta updates) for Tier 2, or full SDD artifacts for Tier 3 (`docs/odd-hybrid.md`, `docs/sdd.md`).
3. Implement with minimal diffs and tests. Tests must be honest: prove fail-to-pass with `bash .agents/audit/red-green.sh --cmd "<test command>"` and report only the counts the runner printed.
4. Run the relevant checks: `bash .agents/audit/scan.sh <check>` (list in section 11).
5. Run `bash .agents/audit/skill-sync.sh changed`: update every project skill reported as possibly stale in the same change, or acknowledge a no-behavior-change with a commit trailer `Skill-Sync: <name> (reason)`.
6. Commit atomically (`git-workflow`).

## 8. Project skills (recording how this repository does it)

When you implement or change something a base skill covers (rate limits, auth, ads, payments, WhatsApp, an AI feature...):

1. Copy `.agents/templates/project-skill.md` to `.agents/skills/<name>/SKILL.md` (names: `docs/living-skills.md`, "Suggested names").
2. Set `metadata: kind: project` and `extends: <base-skill>`; fill Purpose, Files (real paths), Rules, Control coverage (one row per base control), Accepted residual risk, Manual steps, Traps, Upstream candidates.
3. Validate: `bash .agents/audit/skill-sync.sh lint` and `refs`; summarize with `coverage`.

A worked example: `examples/overlay-ads.md`.

## 9. CI in a project (suggested)

```yaml
# .github/workflows/skills.yml
name: skills
on: [pull_request]
jobs:
  skills:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - run: bash .agents/audit/skill-sync.sh lint --strict
      - run: bash .agents/audit/skill-sync.sh refs --strict
      - run: bash .agents/audit/scan.sh secrets --strict        # start with secrets; add checks as you triage
      - run: bash .agents/audit/skill-sync.sh changed --base origin/${{ github.base_ref }}
```

`scan.sh` is heuristic: triage findings first, keep a baseline, and add `--strict` to a check only when its findings are clean. `skill-sync.sh changed` warns (it never fails without `--strict`): it reports "possibly stale", not "wrong".

## 10. Keeping projects in sync with the library

**Hub-and-Spoke (Node.js `>= 20`, recommended):**

```bash
# Migrate an older repo without .agents/skills-lock.json
node ~/src/pingelo-skills/.agents/sync.mjs migrate ../legacy-project --agents=all

# Check drift across all registered projects, pull 3-way updates, or promote improvements
node ~/src/pingelo-skills/.agents/sync.mjs status --all
node .agents/sync.mjs pull                          # preserves local edits; writes .hub-incoming on conflict
node ~/src/pingelo-skills/.agents/sync.mjs pull --all
node .agents/sync.mjs promote --include-local --pr  # runs leak-guard before opening a hub branch
```

`install.mjs` and `sync.mjs` never overwrite `.agents/memory/`, `.agents/local/`, project skills, or `DESIGN.md`. Override paths across machines with `AGENTS_HUB_PATH` and `AGENTS_REGISTRY_PATH`.

**Bash alternative (`scripts/install.sh`):**

```bash
cd ~/src/pingelo-skills && git pull
bash scripts/install.sh --target ../my-project --check     # OUTDATED, MODIFIED, MISSING
bash scripts/install.sh --target ../my-project --packs core,legal,security,ops,quality
bash ../my-project/.agents/audit/skill-sync.sh lint        # new base controls appear as missing coverage rows
```

The installer skips base skills modified locally and names it did not install; it never overwrites project skills. Move local edits into a project skill or upstream them, then reinstall (use `--force` deliberately).

## 11. Command reference

### `scripts/install.sh` (library)

| Option | Effect |
|---|---|
| `--target DIR` | project directory (required) |
| `--packs a,b,c` or `all` | packs to install (default `core,legal,security,ops,quality`) |
| `--agents-md` | create `AGENTS.md` from the template with rows only for installed skills; if it exists, write `.agents/AGENTS.routing.md` instead |
| `--remediation` | install the one-shot prompts to `.agents/remediation/` and gitignore them with `.agents/remediation-reports/` |
| `--mirror claude` | also copy skills to `.claude/skills/` |
| `--check` | report library version and drift (`MODIFIED`, `MISSING`) against the lock |
| `--force` | overwrite locally modified or same-named skills |
| `--dry-run` | list what would be installed |

### `.agents/audit/scan.sh <check> [path|url] [--strict] [--history]`

| Check | Finds |
|---|---|
| `secrets` | hardcoded keys and tokens (`--history` also scans git history; output is redacted) |
| `envleak` | tracked `.env`, secrets behind public env prefixes, Docker and Laravel env handling |
| `third-party` | fonts, CDNs, embeds and scripts that leak visitor IPs |
| `replay`, `trackers` | session replay; analytics, pixels and ad SDKs that need consent |
| `sourcemaps`, `headers URL`, `debugroutes URL` | production source maps, security headers, risky exposed paths |
| `ratelimit` | limiter usage and auth routes |
| `unsubscribe`, `agegate`, `dmca` | email opt-out, age screen, takedown page |
| `compose`, `origin URL IP` | container conventions and published ports; direct-origin access behind a CDN |
| `analytics`, `adsense [URL]`, `seo [URL]` | Google Analytics, AdSense and search eligibility (repository or live) |
| `tests`, `traceability` | fake-test smells and CI test integrity; requirement IDs vs tests |
| `meta`, `ai` | Meta platform and WhatsApp smells; LLM provider and chatbot smells |
| `all` | every static check |

### Other tools

| Command | Purpose |
|---|---|
| `.agents/audit/red-green.sh --cmd "<tests>" [--base REF] [--tests "glob"] [--keep "glob"] [--dry-run]` | proves fail-to-pass: tests fail without the production change and pass with it |
| `.agents/audit/verify-phase.sh --base REF --worktree DIR --files LIST --test "<tests>" [--fmt ...] [--lint ...]` | checks a phase delivery in an isolated worktree: copy, formatting, lint, tests, fail-to-pass and edited migrations |
| `python .agents/audit/mutate-batch.py mutations.json "<tests>"` | runs a phase's targeted mutations, base green before and after, each verdict with the name of the failing test |
| `/grill-me`, `/planning`, `/security-audit`, `/pingelo-code-review`, `/reframe-app`, `/reframe-game`, `/video-prod` | Claude Code commands that install and `sync.mjs pull` write to `.claude/skills/`; each one opens the matching skill |
| `python .agents/audit/mutate-switch.py --worktree DIR --crate PATH --out DIR [--diff BASE] [--accepted FILE] [--resume] [file.rs ...]` | Rust: compiles every mutant once behind a switch and runs each one against the tests that reach it; exits 0 only when every mutant is killed or accepted with a written reason |
| `.agents/audit/skill-sync.sh changed [--staged \| --base REF]`, `refs`, `lint [skill]`, `coverage` | keeps project skills in sync with code and with base controls |
| `scripts/harvest.sh [--all] <project> ...` (library) | collects "Upstream candidates" from projects |
| `scripts/validate.sh` (library) | structure, registration, counts, links, control IDs, prompts |
| `scripts/selftest.sh` (library) | regression tests of the tools (installer, scanner, red-green, skill-sync, allowlist) on throwaway fixtures; runs in CI |
| `scripts/gen-catalog.sh` (library) | regenerates `docs/control-catalog.md` and `docs/control-ids.txt` |
| `.agents/skills/container-vps-hardening/scripts/cdn-allowlist.sh --out FILE` | generates the Traefik allowlist from a CDN's published ranges |

## 12. What ends up in a project

```text
AGENTS.md                         routing and rules (yours)
.agents/skills/<base>/            installed base skills (do not edit)
.agents/skills/<project>/         project skills you write (kind: project)
.agents/hooks/                    blocking Read-Before-Write gate, 85 static rules, session-start, pre-compact
.agents/sync.mjs & .agents/sync/  Hub-and-Spoke sync CLI (pull, promote, status)
.agents/memory/                   project-owned persistent memory (MEMORY.md + topics/*.md)
.agents/local/                    gitignored ephemeral state (HANDOFF.md, MEMORY.local.md, candidates/)
.agents/audit/                    scan.sh, skill-sync.sh, red-green.sh
.agents/templates/                feature-spec, project-skill, compliance-profile, remediation-report, test-*
.agents/remediation/              one-shot prompts (gitignored)
.agents/remediation-reports/      their reports (gitignored)
.agents/skills-lock.json          LF-normalized SHA-256 lockfile for 3-way sync
.agents/pingelo.lock              installed version, packs, skill hashes
docs/compliance-profile.md        decisions: audience, countries, features, accepted risks
```

## 13. Maintaining the library itself

1. Edit or add a skill; follow `docs/guardrail-skills.md` (controls table, detection, fixes, verification, prompt).
2. New control IDs are appended, never renumbered or reused (`docs/control-ids.txt`); lessons from projects arrive through `harvest.sh` and prompt `31`.
3. Register new routers in both `AGENTS.md` files and the README; list other guardrails in a router.
4. `bash scripts/gen-catalog.sh && bash scripts/validate.sh && bash scripts/selftest.sh`. A change to a tool needs a fixture assertion in `scripts/selftest.sh`.
5. Add a CHANGELOG entry and bump `VERSION`.

## 14. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `install.sh` prints `SKIPPED (modified locally)` | the base skill was edited in the project; move the knowledge into a project skill, or use `--force` |
| `SKIPPED (a skill with this name already exists...)` | a project skill shares a library skill's name; rename it |
| Scripts fail with `$'\r': command not found` | CRLF line endings (Windows autocrlf); the library and installed projects carry a `.gitattributes` rule for `*.sh`; run `git add --renormalize .` once and re-checkout |
| `scan.sh` reports something that is fine | it is a heuristic; triage, record in the report, and keep a baseline before using `--strict` |
| `red-green.sh` treats a test file as production code | its name does not match the usual patterns (`test_*`, `*_test.*`, `*.spec.*`, files under `tests/`...); pass `--tests "glob ..."` |
| `red-green.sh` says "nothing to prove" | no production change in the change set, or no test files; for tests of existing behavior use the manual single-fault check in `test-integrity` |
| `red-green.sh` says tests pass without the change | the tests do not verify it; rewrite them (that is the point of the tool) |
| `skill-sync.sh` finds nothing | project skills need `metadata: kind: project` and real paths in `## Files` |
| Agent ignores the skills | check that `AGENTS.md` has the routing rows (`--agents-md`), that the agent reads `AGENTS.md`, and use `--mirror claude` for Claude Code |
| `validate.sh` fails in the library | read the message: missing router registration, cited prompt not found, control ID not recorded (run `gen-catalog.sh`), removed ID not retired |

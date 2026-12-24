# Guardrail Skills

Guardrail skills are the second kind of skill in this library. They exist because some problems are not procedures ("how to implement a feature") but standing rules that must hold in every project: no secrets in git, auth routes rate limited, renewal terms next to the pay button, no session replay.

## Two kinds of skill

| | Procedure skill (universal) | Guardrail skill |
|---|---|---|
| Question it answers | How do I do this kind of work? | Is this project safe and compliant, and how do I fix it if not? |
| Shape | Workflow with discovery, outputs and rollback | Table of checkable controls with detection and fix recipes |
| Stack knowledge | None (discover first) | Allowed in `Fix Recipes`, labeled per stack |
| Anatomy | 12 sections (`docs/skill-authoring.md`) | 8 sections (below) |
| Frontmatter | `name`, `description` | plus `metadata.kind: guardrail`, `metadata.pack` |
| Registry | `AGENTS.md`, `templates/AGENTS.md`, README | listed in a router skill; routers are registered in the three files |
| Count in README | "31 Universal Skills" | "53 Guardrail Skills" |

## Anatomy (enforced by `scripts/validate.sh`)

1. `Purpose & Scope`: the risk in two or three sentences, with verified exposure figures and dates when they exist.
2. `Applies When`: the feature or fact that makes the skill relevant. Guardrails are conditional; this is how projects avoid irrelevant work.
3. `Controls`: a table `| ID | Rule | Sev |`. IDs are `LEG-NN.n`, `SEC-NN.n`, `OPS-NN.n`, `ANA-NN.n`, `ADS-NN.n`, `SEO-NN.n`, `GRW-NN.n`, `TST-NN.n`, `MET-NN.n`, `AI-NN.n`, `DSK-NN.n`, `DSN-NN.n` or `GAM-NN.n` and never change meaning. Sev is C (critical), H (high), M (medium), L (low). One rule per row, one checkable statement.
4. `Detection`: commands and read-only steps. Prefer `scripts/audit/scan.sh` checks; add manual reads where a heuristic cannot decide.
5. `Fix Recipes`: smallest correct fixes, per stack (Laravel, Next.js or Node, Android, Docker or Traefik as relevant).
6. `Verification`: tests or observable evidence that prove the control.
7. `Anti-Patterns & Traps`: how the control is usually faked or broken.
8. `Remediation Prompt`: the prompt file in `prompts/remediation/` that applies the skill to an existing project.

## Routers

Eleven guardrail skills have `role: router`:

- `compliance-scoping` decides which legal and privacy guardrails apply (profile in `docs/compliance-profile.md`).
- `hardening-baseline` indexes the security guardrails and holds the per-endpoint checklist.
- `meta-platform` carries the core rules for Meta apps and indexes the WhatsApp skills.
- `ai-providers` carries the core rules for LLM providers and indexes `ai-chatbots`.
- `test-integrity` carries the core rules for honest tests and indexes `test-evidence`.
- `growth-baseline` indexes the analytics, ads and search guardrails and the decisions that must exist before adding Google tags or ads.
- `desktop-app-hardening` carries the rules for desktop shells and indexes the desktop skills.
- `web-game-dev` and `desktop-game-dev` carry the rules for browser and native games. `desktop-game-dev` has one control group and one reference per engine (Bevy, Godot, Unreal). They share visual targets and one Blender script, and each installs on its own.
- `procedural-game-pipeline` orders the production of a game made only from code: documents, asset contract, organic characters and visual approval. It names one of the two engine skills as the owner of rendering rules and uses its Blender script.
- `design-baseline` indexes the internal UI/UX guardrails (`ui-ux-core`, `ui-motion-ergonomics`, `ui-anti-slop-audit`) and third-party design skills, their conflict order and the consent rule for bundled executables.
- `compliance-gate` runs the whole set in order for launches and quarterly reviews.

Only routers appear in `AGENTS.md`, which keeps the always-loaded context small. Agents that auto-discover skills by frontmatter (for example Claude Code through `.claude/skills/`) can still trigger any guardrail directly from its `description`.

## Severity and release rules

- Critical: block release. High: fix before release or record an accepted risk with owner and date. Medium: schedule. Low: backlog.
- Accepted risks are written in `docs/compliance-profile.md` and reviewed every quarter.

## Third-party skills

Skills by other authors are vendored unmodified, pinned in `skills-lock.json` (source, commit when known, license, pack, `contentHash`) and credited in `THIRD-PARTY-NOTICES.md`. `scripts/third-party.sh verify` (part of `validate.sh`) fails when a copy changes. To update one: review the upstream diff, replace the directory, set `ref`, run `scripts/third-party.sh hash <name>` and record the result, add a CHANGELOG entry.

## Authoring a new guardrail

1. Write the control rows first; if a rule cannot be checked, it is advice and belongs in a procedure skill or in documentation.
2. Add detection that works without network access when possible; add a `scan.sh` check only if the heuristic is cheap and low-noise.
3. Cite figures and dates only after verifying them against a primary or reputable source, and say "verify with counsel" for anything jurisdiction-specific.
4. Add the remediation prompt and list it in `prompts/remediation/README.md`.
5. List the skill in the matching router, run `bash scripts/validate.sh`, regenerate the catalog with `bash scripts/gen-catalog.sh`.

## Limits

Scanners and checklists find common defects; they do not prove compliance. Legal text, contracts, registrations and insurance need people. `docs/legal-ops-checklist.md` lists the non-code obligations. Nothing in this library is legal advice.

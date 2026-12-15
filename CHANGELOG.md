# Changelog

All notable changes to `pingelo-skills` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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

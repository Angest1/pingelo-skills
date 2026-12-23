# Contributing to pingelo-skills

Thank you for your interest in contributing to `pingelo-skills`! This project is an open-source, stack-agnostic library of software engineering skills, AGENTS.md rules, and templates powered by Specification-Driven Development (SDD).

## Guiding Principles

When contributing skills, templates, or documentation, always keep these core tenets in mind:

1. **Stack & Vendor Agnostic (universal skills)**: Every universal skill must work seamlessly across diverse languages (Rust, Python, Go, TypeScript, Java, C#, etc.), frameworks, architectures (monolith, microservices, serverless, mobile, embedded), and AI providers (Gemini, Claude, Codex, local models, etc.). Concrete tools and commands must only appear as illustrative examples, explicitly tagged as such.
2. **Specification-Driven Development (SDD)**: Foster engineering discipline where specification, architectural alignment, and planning precede code modifications when complexity warrants it.
3. **Engineering Procedures, Not Mere Prompts**: Skills must provide structured engineering workflows, discovery steps, safe boundaries, validation practices, failure handling, and anti-patterns.
4. **Living Synchronization**: Documentation, rules, and skills must stay synchronized with repository evolution in the same commit.

## Skill Structure Standard

Every universal skill located in `.agents/skills/<skill-name>/SKILL.md` must adhere to standard YAML frontmatter and contain the following standard sections (enforced by `scripts/validate.sh`):

```markdown
---
name: skill-name
description: Clear, action-oriented description of what this skill does and when to read it.
---
# Skill Title

## Purpose & Scope
## When to Use
## Preconditions & Inputs
## Discovery Phase
## Workflow & Method
## Outputs & Artifacts
## Safe Actions & Guardrails
## Validation & Verification
## Failure Handling & Rollback
## Success Criteria
## Anti-Patterns & Traps
## Lightweight Variant
```

## Kinds of Contribution

| You are adding | Standard | Where it is enforced |
|---|---|---|
| A universal skill | 12-section anatomy above, agnostic (`docs/agnosticism-audit.md`) | `scripts/validate.sh`; register in `AGENTS.md`, `templates/AGENTS.md`, `README.md` |
| A guardrail skill | `metadata: kind: guardrail`, a `pack`, and the 8 guardrail sections: Purpose & Scope, Applies When, Controls (table `ID, Rule, Sev`), Detection, Fix Recipes, Verification, Anti-Patterns & Traps, Remediation Prompt (`docs/guardrail-skills.md`). Stack and vendor specifics only in labeled Fix Recipes; cite figures and dates only after verifying them against a primary source | `scripts/validate.sh` |
| A new control | Next free ID of that skill, never renumbered or reused; retire with `ID retired` in `docs/control-ids.txt` and explain in the CHANGELOG (project skills reference IDs) | `scripts/validate.sh`, `scripts/gen-catalog.sh` |
| A remediation prompt | `prompts/remediation/NN-name.md` following the existing shape (analyze, report, fix, verify, human actions, done when); list it in `prompts/remediation/README.md` and cite it from the skill's Remediation Prompt section | `scripts/validate.sh` |
| A scanner check or tool change | dependency-free bash; heuristic checks must not print secrets; add a fixture test (`scripts/selftest.sh`) | `scripts/selftest.sh` |
| A deterministic hook or static rule | zero-dependency Node.js ESM (`>= 20`) under `.agents/hooks/`; register in `manifest.json` and `rule-catalog.json`; add dirty/clean fixtures | `node .agents/test-hooks.mjs`, `node .agents/hooks/audit-rules.mjs --coverage` |
| A sync or memory protocol change | preserve backward compatibility with `.agents/skills-lock.json` and never overwrite `.agents/memory/` or `.agents/local/` | `node .agents/test-sync.mjs`, `node .agents/test-memory.mjs` |
| A lesson learned in a project | add it under `## Upstream candidates` in the project skill or `.agents/local/candidates/`; promote with `node .agents/sync.mjs promote` or `scripts/harvest.sh` | review |

Project skills (`metadata: kind: project`) belong to the adopting repository, not to this library; see `docs/living-skills.md`.

## How to Contribute

1. **Fork and Branch**: Fork the repository and create a feature branch (`git checkout -b feature/new-skill`).
2. **Draft the Skill or Template**: Follow the standard for its kind (table above) or use `templates/` as reference.
3. **Audit for Agnosticism** (universal skills): Run through the 8-point agnosticism questions in `docs/agnosticism-audit.md`.
4. **Register**: Universal skills and routers go in the routing tables of `AGENTS.md`, `templates/AGENTS.md` and `README.md`; other guardrails are listed in a router skill.
5. **Regenerate and validate**: Run `bash scripts/gen-catalog.sh` (catalog and control IDs), then `node .agents/test-hooks.mjs`, `node .agents/test-guards.mjs`, `node .agents/test-pingelo-guard.mjs`, `node .agents/test-reframe-game.mjs`, `node .agents/test-reframe-app.mjs`, `node .agents/test-video-prod.mjs`, `node .agents/test-video-qa.mjs`, `node .agents/test-memory.mjs`, `node .agents/test-sync.mjs`, `node .agents/hooks/audit-rules.mjs --coverage`, `bash scripts/validate.sh`, and `bash scripts/selftest.sh`; fix every reported problem. The same checks run in CI on each pull request.
6. **Document the change**: add a `CHANGELOG.md` entry and bump `VERSION` (patch for fixes, minor for new skills or controls, major for breaking changes).
7. **Submit a Pull Request**: Provide a clear explanation in the PR description using the pull request template.

## Code Style & Language

- All documentation, skills, and templates are maintained in standard, professional English.
- Use GitHub Flavored Markdown (GFM) with clear headings, tables, bullet points, and code blocks.

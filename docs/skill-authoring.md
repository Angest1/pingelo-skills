# Skill Authoring Guide

> **How to author, refine, and maintain universal engineering skills in `pingelo-skills`.**

---

## 1. Principles of Effective Skills

1. **Engineering Procedures, Not Prompt Scripts**: A skill must teach an agent *how to think, discover, verify, and handle failures*, not merely give a list of canned sentences.
2. **Strict Agnosticism**: Never assume a single language, framework, or vendor. Use discovery instructions so the agent identifies the local project stack.
3. **Evidence-Based Action**: Always include a validation section requiring execution and output verification.
4. **Actionable Conciseness**: Avoid prose filler; use structured markdown, bullet points, checklists, and Mermaid diagrams.

---

## 2. The Standard Skill Template

Every universal skill authored in `.agents/skills/<skill-name>/SKILL.md` follows this template (section 3 defines the reduced set for project-specific skills):

```markdown
---
name: [skill-name]
description: [Action-oriented description of what this skill does and when to read it]
---

# [Skill Title] Skill

## Purpose & Scope
[Define what the skill covers and its engineering domain]

## When to Use
[List explicit scenarios when this skill should be read]

## Preconditions & Inputs
[List required context, inputs, or prerequisites]

## Discovery Phase
[Instructions to discover local tools, files, and conventions without assumptions]

## Workflow & Method
[Step-by-step engineering procedure with workflow diagram]

## Outputs & Artifacts
[List tangible deliverables produced]

## Safe Actions & Guardrails
[Non-negotiable constraints, boundaries, and safety rules]

## Validation & Verification
[How to execute real commands and verify results]

## Failure Handling & Rollback
[Concrete recovery steps if errors or regressions occur]

## Success Criteria
[Objective definition of done]

## Anti-Patterns & Traps
[Common anti-patterns, pitfalls, and mistakes to avoid]

## Lightweight Variant
[Streamlined process for low-complexity or small tasks]
```

---

## 3. Universal, Guardrail and Project Skills

| Kind | Describes | Anatomy |
|---|---|---|
| **Universal** (this library) | A procedure valid in any codebase | All twelve sections of the template |
| **Guardrail** (this library, `metadata.kind: guardrail`) | Standing, checkable rules with stable control IDs | The eight guardrail sections (`docs/guardrail-skills.md`) |
| **Project skill** (added by an adopting repository, `metadata.kind: project`) | How one subsystem of one codebase implements a base skill: real files, contracts, invariants, deviations, accepted risks, traps | `templates/project-skill.md`; required: `Purpose and scope`, `Files`, `Control coverage` (when `extends` is set), `Common errors / traps`, `Upstream candidates` |
| **Project workflow skill** (rare) | A repeatable process specific to one repository that implements no base skill | `Purpose & Scope`, `When to Use`, `Workflow & Method`, `Safe Actions & Guardrails`, `Validation & Verification`, `Anti-Patterns & Traps` |

For a project skill (full model in `docs/living-skills.md`):

- Name real paths, symbols, commands, and limits. Agnosticism does not apply; precision does.
- The frontmatter `description` names the files, symbols and variables that should trigger loading the skill.
- Record what cannot be derived by reading one file: cross-module contracts, the single source of truth for each rule, the reason behind a non-obvious constraint, and the decisions behind accepted risks.
- Add any other standard section only when it carries information. An empty or generic section costs context and teaches nothing.
- Never edit an installed base skill to record local behavior; extend it with a project skill and keep it in sync with `bash .agents/audit/skill-sync.sh`.

---

## 4. Step-by-Step Skill Authoring Workflow

1. **Identify the Engineering Need**: Determine whether the skill represents a universal engineering workflow (e.g., `performance-review`, `security-audit`) or a project-specific domain workflow.
2. **Draft the Skill File**: Create `.agents/skills/<name>/SKILL.md` using the template above.
3. **Audit Agnosticism** (universal skills only): Check against the 8-point rubric in `docs/agnosticism-audit.md`.
4. **Register in AGENTS.md**: Add an entry to the skills routing table in `AGENTS.md` and `templates/AGENTS.md`:
   ```markdown
   | `.agents/skills/<name>/SKILL.md` | [Trigger condition: read it when you are about to...] |
   ```
5. **Add Reference Files Only When Needed**: Long lookup material (tables, profiles, contracts) may live beside the skill as `.agents/skills/<name>/<topic>.md`, linked from `SKILL.md`, so it is loaded only on demand.
6. **Verify and Commit**: Run `bash scripts/validate.sh` (anatomy, registration, skill counts, links, notation) and commit the skill alongside any relevant templates only when it exits 0.

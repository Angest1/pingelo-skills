# Specification-Driven Development (SDD) Guide

> **A comprehensive operational guide to the SDD lifecycle for AI coding agents and engineering teams.**

---

## 1. What is Specification-Driven Development?

**Specification-Driven Development (SDD)** is an engineering methodology where formal, unambiguous specifications precede code implementation. Unlike traditional code-first or prompt-and-pray workflows, SDD establishes clear contracts, boundaries, state transitions, and error behaviors before a single line of production code is written.

In `pingelo-skills`, every request first passes through the **Hybrid SDD + ODD Triage Gate** (`.agents/skills/adaptive-workflow/SKILL.md`; overview in [`docs/odd-hybrid.md`](odd-hybrid.md)): small and medium tasks without high-risk triggers take lightweight ODD paths (Tier 0–2), while high-risk, contract, compliance, and architectural changes escalate automatically to **Tier 3 — Full SDD** below.

### The Core Hybrid Triage & SDD Flow

```mermaid
flowchart TD
    Idea["0. Incoming Request"] --> Triage{"Triage Gate (.agents/skills/adaptive-workflow)\nAuthorize -> Explore -> Classify"}
    Triage -->|"Tier 0: Read-Only"| T0["Inspect & Answer Only\n(zero writes)"]
    Triage -->|"Tier 1: ODD Inline"| T1["minimal-change -> implementation -> testing"]
    Triage -->|"Tier 2: ODD Feature Spec"| T2["Single templates/feature-spec.md\n(verbatim + deltas) -> implementation -> testing"]
    Triage -->|"Tier 3: Full SDD (Mandatory Escalation)"| Disc["1. Discovery (.agents/skills/project-discovery)"]
    Disc --> Brain["2. Brainstorming (.agents/skills/brainstorming)"]
    Brain --> Grill["3. Grill-Me Decisions (.agents/skills/grill-me)"]
    Grill --> Req["4. Requirements (.agents/skills/requirements)"]
    Req --> Spec["5. Technical Specification (.agents/skills/specification)"]
    Spec --> Arch["6. Architecture & ADRs (.agents/skills/architecture)"]
    Arch --> Plan["7. Implementation Plan (.agents/skills/planning)"]
    Plan --> Orch["8. Phase Orchestration (.agents/skills/phase-orchestration)"]
    Orch --> Impl["9. Implementation (.agents/skills/implementation)"]
    Impl --> Val["10. Validation & Testing (.agents/skills/testing)"]
    Val --> Audit["11. Audit (.agents/skills/security-review & dependency-audit)"]
    Audit --> Rel["12. Release (.agents/skills/release-validation)"]
```

---

## 2. Detailed Stage Breakdown

### Stage 1: Idea & Discovery
- **Input**: User prompt, feature request, or problem brief.
- **Action**: Run `.agents/skills/project-discovery` to inspect project manifests, directory layouts, and native verification scripts.
- **Output**: Populated `templates/project-context.md`.

### Stage 1a: Brainstorming
- **Input**: Problem brief and project context.
- **Action**: Run `.agents/skills/brainstorming` to diverge on approaches, candidate modules and risks, then converge on a reasoned recommendation and a first-release scope.
- **Output**: `docs/brainstorm.md` with Decided, Open and Parked lists.
- **Skip when**: the change is small and its shape is already settled (use the skill's Lightweight Variant or go straight to requirements).

### Stage 1b: Grill-Me (Decision Closure)
- **Input**: The brainstorm's Open list and every unconfirmed assumption.
- **Action**: Run `.agents/skills/grill-me` to ask the user closed, option-based questions in rounds until no assumption that changes scope, data model, security or cost remains. Conventional technical choices are declared as defaults, not asked.
- **Output**: Decision log, technical defaults and pending third-party inputs inside `docs/requirements.md`.

### Stage 2: Requirements Analysis
- **Input**: Project context, user prompt, `docs/brainstorm.md` and the decision log.
- **Action**: Run `.agents/skills/requirements` to resolve ambiguities, extract user stories, and define verifiable acceptance criteria.
- **Output**: Populated `templates/requirements.md`.

### Stage 3: Technical Specification
- **Input**: Requirements and domain goals.
- **Action**: Run `.agents/skills/specification` to define:
  * Domain models and entity schemas.
  * Public interfaces (REST endpoints, CLI flags, gRPC methods).
  * State machines and allowed transitions.
  * Error catalog with explicit failure semantics.
  * Non-negotiable domain invariants.
- **Output**: Populated `templates/specification.md` (`SPEC.md`).

### Stage 4: Architectural Alignment
- **Input**: Specification and system context.
- **Action**: Run `.agents/skills/architecture` to establish layer boundaries (Presentation → Application → Domain ← Infrastructure), data flow sequences, and author Architecture Decision Records (ADRs).
- **Output**: Populated `templates/architecture.md` and ADRs in `docs/decisions/`.

### Stage 5: Implementation Planning
- **Input**: Technical specification and architecture definition.
- **Action**: Run `.agents/skills/planning` to create dependency-ordered milestones, atomic task checklists, risk mitigations, and rollback strategies.
- **Output**: Populated `templates/implementation-plan.md` (`PLAN.md`).

### Stage 5b: Phase Orchestration (multi-session builds)
- **Input**: Approved implementation plan.
- **Action**: Run `.agents/skills/phase-orchestration` when the plan is larger than one session can finish with full verification: cut it into phases (one per session) with explicit dependencies and write sets, write a self-contained prompt per phase, verify each phase independently before closing it, and stop for the user at secrets, deployments and irreversible actions.
- **Output**: `docs/plans/PLAN.md` (phase table and state) and `docs/phases/NN-<name>/{prompt.md,handoff.md,validation-report.md}`. Stages 6 to 8 then run inside each phase.

### Stage 6: Test-First Implementation
- **Input**: Approved implementation plan.
- **Action**: Run `.agents/skills/implementation` and `.agents/skills/testing`. Write automated unit/integration tests first (Red), implement minimal focused code to pass (Green), and adhere to single source of truth.
- **Output**: Clean source code, automated test suites.

### Stage 7: Evidence-Based Validation
- **Input**: Implemented code and tests.
- **Action**: Run the native verification sequence (`format → lint → typecheck → test → build`).
- **Output**: Populated `templates/validation-report.md`.

### Stage 8: Security & Quality Audit
- **Input**: Validation report and diff.
- **Action**: Run `.agents/skills/security-review`, `.agents/skills/dependency-audit`, and `.agents/skills/code-review`. Verify trust boundaries, input limits, least privilege, and zero high/critical CVEs.
- **Output**: Completed audit sign-off and security regression tests.

### Stage 9: Release & Documentation Sync
- **Input**: Audited release candidate.
- **Action**: Run `.agents/skills/release-validation`, `.agents/skills/documentation`, and `.agents/skills/skill-maintenance`. Perform pre-flight smoke tests, bump versions, update changelogs, and synchronize living skills.
- **Output**: Production-ready release artifacts and updated documentation.

---

## 3. SDD for Greenfield vs. Brownfield Projects

### Greenfield Projects (From Scratch)
For new projects, SDD ensures you build on solid architectural bedrock:
1. **Specify First**: Define the domain model and primary API contracts (`templates/specification.md`).
2. **Decide Architecture**: Record technology choices and layer rules in ADRs (`templates/decision-record.md`).
3. **Plan Milestones**: Phase the implementation from Domain → Infra → App → UI.
4. **Implement with Tests**: Build iteratively with full test coverage at every milestone.

### Brownfield Projects (Existing Codebases)
For existing repositories, SDD prevents regressions and architectural degradation:
1. **Discover First**: Detect existing conventions, linters, and test runners before modifying files.
2. **Contract Compatibility**: Ensure changes are additive or follow the Expand & Contract pattern (`.agents/skills/regression-analysis`).
3. **Targeted Diffs**: Keep diffs minimal and focused; do not introduce unrelated refactoring.
4. **Synchronize Skills**: Update living skills in `.agents/skills/` whenever conventions or contracts evolve.

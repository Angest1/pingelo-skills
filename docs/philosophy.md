# Engineering Philosophy & Core Principles

> **The philosophical foundations and engineering culture of `pingelo-skills`.**

---

## 1. The Need for Specification-Driven Development (SDD)

In the era of autonomous AI coding agents, the bottleneck of software engineering has shifted from *typing speed* to *specification precision, architectural integrity, and verification rigor*.

When an AI agent writes code without an explicit specification, it is forced to infer domain rules, error handling semantics, data boundaries, and edge cases from ambiguous prompts. This leads to:
* **Hallucinated Contracts**: Inventing API payloads, parameter names, or database fields that do not exist or clash with existing systems.
* **Architectural Erosion**: Bypassing layer boundaries (e.g., querying databases directly from UI views) because the agent takes the shortest path to satisfy a prompt.
* **Phantom Verification**: Claiming that an implementation works because it looks syntactically plausible, without running real tests or checking actual exit codes.

**Specification-Driven Development (SDD)** solves this by making specification a formal, first-class phase:
`Specification → Architecture → Plan → Implementation → Validation`

---

## 2. Core Pillars of pingelo-skills

### I. Inspect Before Modifying
Never guess signatures, file paths, interfaces, or configuration keys. An engineer or agent must always inspect existing code, tests, and configuration before authoring changes.

### II. Discover Before Assuming
Every software project has its own native toolchain, package manager, and script runners. A system must discover the actual project configuration (`Cargo.toml`, `pyproject.toml`, `package.json`, `go.mod`, etc.) rather than imposing arbitrary external tooling.

### III. Single Source of Truth (SSOT)
Every business rule, validation constraint, schema definition, and domain constant must have exactly one authoritative definition. Calculation logic and validation bounds must never be duplicated across inconsistent layers.

### IV. Dependency Inversion & Layer Encapsulation
Dependencies must point inward toward the pure domain core. High-level policies must never depend on low-level infrastructure details:
`Presentation → Application → Domain ← Infrastructure`

### V. Minimal, Controlled Diffs
Code changes must be strictly focused on the assigned task. Never mix cosmetic reformatting, stylistic preferences, or opportunistic refactoring into a functional feature diff.

### VI. Evidence-Based Validation
Never claim that a build, lint, or test passed without executing the project's native verification commands and inspecting the output and exit codes. Confidence comes from verifiable evidence, not assumptions.

### VII. Fail-Closed Security & Trust Boundaries
Systems must fail securely by default. When an authentication token, signature, or authorization check fails or encounters an unhandled state, access is denied. All data crossing trust boundaries must be strictly bounded and sanitized.

### VIII. Living Knowledge Bases
Documentation and skills are not static archives—they are living components of the repository. When architectural rules, endpoints, or conventions change, the corresponding documentation and skills must be updated in the **same commit**.

---

## 3. The Engineering Mindset: Human-AI Collaboration

`pingelo-skills` is designed to elevate both human engineers and AI coding agents into disciplined, methodical software craftsmen:

1. **Clarity Over Cleverness**: Code should be obvious, readable, and maintainable rather than cryptic or overly abstract.
2. **Deterministic Over Heuristic**: Rely on deterministic type systems, explicit schemas, and comprehensive automated test suites.
3. **Scientific Over Speculative Debugging**: Formulate falsifiable hypotheses, construct minimal reproducible examples, and fix root causes rather than patching symptoms.

# Agnosticism Audit & Verification Rubric

> **Checklist and evaluation rubric ensuring that `pingelo-skills` remains 100% stack, framework, language, and vendor agnostic.**

---

## 1. The 8-Point Agnosticism Evaluation

To verify that skills, templates, and rules are truly universal, evaluate every document against these 8 core questions:

| Evaluation Question | Verification Rubric |
|---|---|
| **1. Can a Python project use it?** | Does the skill teach discovery of `pyproject.toml`, `poetry`, `pytest`, `mypy`, `flake8` without assuming Node/npm? |
| **2. Can a Rust project use it?** | Does the skill teach discovery of `Cargo.toml`, `cargo test`, `cargo clippy`, `cargo fmt` without assuming JavaScript or dynamic runtimes? |
| **3. Can a TypeScript / Node / Go / Java / .NET project use it?** | Are manifest and runner discoveries generic enough to accommodate `pnpm`, `go test`, `gradle`, `mvn`, `dotnet test` seamlessly? |
| **4. Can a Mobile project use it?** | Does it accommodate Flutter, React Native, Swift, Kotlin, and Gradle workflows without assuming web servers? |
| **5. Can a Monolith use it?** | Does the layered architecture and SDD flow scale cleanly to single-codebase applications? |
| **6. Can a Distributed / Microservices system use it?** | Are interface contracts (REST, gRPC, event-driven), trust boundaries, and regression patterns applicable across multi-service topologies? |
| **7. Can a greenfield project build from scratch with it?** | Does it provide clear templates and guidance to take an idea from requirements → spec → architecture → plan → release? |
| **8. Can someone with zero knowledge of external reference repos use it?** | Are all guidelines self-contained, with zero proprietary names, private repository paths, or vendor assumptions? |

---

## 2. Leak & Specificity Audit Checklist

Before releasing or contributing to `pingelo-skills`, execute this verification checklist:

This rubric is applied to each contribution; it records no standing verdict. `bash scripts/validate.sh` automates the mechanical part (absolute paths, skill anatomy, registration, links). The remaining items require review.

- [ ] **No Specific Tool Mandates**: No hardcoded `npm test`, `src/foo.ts`, `React`, `PostgreSQL`, `Docker`, `Next.js` as mandatory requirements (concrete tools are marked strictly as illustrative examples).
- [ ] **No Proprietary / Business References**: Zero references to proprietary domain logic, commercial systems, or external private codebases.
- [ ] **No Hardcoded Absolute Paths**: Zero absolute paths (`/home/...`, `C:\...`, `E:\...`) inside reusable skills or templates.
- [ ] **No Secrets or Credentials**: Zero API keys, passwords, private tokens, or connection strings.
- [ ] **Universal English**: All documentation, skills, and templates written in standard technical English.

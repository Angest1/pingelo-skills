# Repository Adoption Playbook

> **How to adopt `pingelo-skills` and SDD into new and existing software repositories.**

---

## 1. Scenario A: Bootstrapping a Greenfield Project (From Scratch)

When starting a brand new repository from an idea:

### Step 1: Initialize Repository & Install the Base
```bash
mkdir my-project && cd my-project && git init
node /path/to/pingelo-skills/.agents/install.mjs . --agents=all
node /path/to/pingelo-skills/.agents/install.mjs . --check
mkdir -p docs/decisions docs/specs docs/plans
```
This installs the skills, deterministic hooks (`.agents/hooks/`), Hub-and-Spoke sync CLI (`.agents/sync.mjs`), templates, and wires Claude Code, Gemini CLI / Antigravity, Cursor, `AGENTS.md`, and Git `pre-commit`. (Bash alternative: `bash /path/to/pingelo-skills/scripts/install.sh --target . --agents-md --mirror claude`.) Choose packs and see all options in `docs/getting-started.md`.

### Step 2: Define Requirements
Copy `.agents/templates/requirements.md` to `docs/requirements.md` and define the user stories, scope, and acceptance criteria using `.agents/skills/requirements`.

### Step 3: Author Technical Specification
Copy `.agents/templates/specification.md` to `docs/specs/SPEC.md` and define domain entities, API schemas, state transitions, and error codes using `.agents/skills/specification`.

### Step 4: Define System Architecture & ADRs
Copy `.agents/templates/architecture.md` to `docs/architecture.md`. Author your first architectural decision records using `.agents/templates/decision-record.md` in `docs/decisions/0001-initial-architecture.md`.

### Step 5: Create Implementation Plan
Copy `.agents/templates/implementation-plan.md` to `docs/plans/PLAN.md`. Decompose into atomic milestones.

### Step 6: Test-First Implementation & Validation
Execute tasks using `.agents/skills/implementation` and `.agents/skills/testing`. Verify with native commands and record evidence in `templates/validation-report.md`.

---

## 2. Scenario B: Adopting in an Existing (Brownfield) Codebase

When integrating `pingelo-skills` into an established project:

### Step 1: Install or Migrate the Base
From the hub: `node /path/to/pingelo-skills/.agents/install.mjs ./my-existing-project --agents=all` (or `node /path/to/pingelo-skills/.agents/sync.mjs migrate ./my-existing-project --agents=all` if the repo already has an older `.agents/` folder without `.agents/skills-lock.json`). It installs skills, hooks, sync tooling, and gitignored remediation prompts without overwriting `.agents/memory/`, `.agents/local/`, or `DESIGN.md`. (Bash alternative: `bash /path/to/pingelo-skills/scripts/install.sh --target . --agents-md --remediation --mirror claude`.) Details and packs: `docs/getting-started.md`.

### Step 2: Run Project Discovery and Scoping
Create `docs/compliance-profile.md` from `.agents/templates/compliance-profile.md` (or paste `.agents/remediation/00-run-all.md` into a fresh agent session: it scopes the project and gives the order of the remediation prompts). Run `.agents/skills/project-discovery` to inspect your repository's manifests (`package.json`, `Cargo.toml`, `pyproject.toml`, etc.) and populate `docs/project-context.md`.

### Step 3: Customize AGENTS.md Routing Table
Tune the table in `AGENTS.md` to point to the relevant skills for your stack, and record each subsystem as a project skill from `.agents/templates/project-skill.md` (one per subsystem; see `docs/living-skills.md`, formerly the reduced core set in `docs/skill-authoring.md`). Record the system's architecture profile from `.agents/skills/architecture/profiles.md` in `AGENTS.md` and `docs/project-context.md`.

### Step 4: Add New Features Using Hybrid SDD + ODD
Route every task through `.agents/skills/adaptive-workflow` (`docs/odd-hybrid.md`): keep small fixes inline (Tier 1), use a single living `feature-spec.md` for medium changes (Tier 2), and escalate schema, public API, auth, payments, legal, or architectural work to Full SDD (Tier 3). Maintain backward compatibility (`.agents/skills/regression-analysis`) and run evidence-based verification plus `node .agents/hooks/audit-rules.mjs --changed` before closing tasks.

---

## 3. Maintenance & Evolution

- Keep `AGENTS.md` and `.agents/skills/` synchronized with the code.
- When adding a new module or invariant, update the relevant skill in the **same commit**.
- Prune stale guidance as the project evolves.

---

## 4. Scenario C: A Project That Already Has Its Own Skills

Typical for the project a library grew out of: rich project skills, no base installed.

1. Install the base: `scripts/install.sh --target ../project --packs all --remediation`. Project skills are left untouched; base skills with the same name are skipped unless `--force` is used.
2. Run `.agents/remediation/30-reconcile-overlays.md`: classify every skill, set `extends`, fill the `Control coverage` table from the code, list gaps and accepted risks, and collect upstream candidates. This is documentation work; no application code changes.
3. Turn the `gap` rows into work using the matching remediation prompts (`00-run-all.md` lists the order), and re-run `skill-sync.sh coverage` to watch gaps close.
4. Harvest upstream candidates into the library (`scripts/harvest.sh`, see `docs/living-skills.md`).

## 5. Closing the Loop in Every Project

- Before finishing any task: `bash .agents/audit/skill-sync.sh changed`; update stale skills or acknowledge with a `Skill-Sync:` trailer.
- In CI: `skill-sync.sh lint --strict` and `skill-sync.sh refs --strict`.
- After a library update (`install.sh`): `skill-sync.sh lint` shows new base controls as missing coverage rows to fill.

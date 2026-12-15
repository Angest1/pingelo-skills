# Hybrid SDD + ODD Guide (Proportional Triage)

> **Right-sizing engineering ceremony without weakening architectural rigor or deterministic compliance.**

`pingelo-skills` pairs **Specification-Driven Development (SDD)** with **Organic Driven Development (ODD)** through a single entry gate defined in [`.agents/skills/adaptive-workflow/SKILL.md`](../.agents/skills/adaptive-workflow/SKILL.md).

---

## 1. Why Hybrid SDD + ODD?

- **Pure Full SDD on every task** creates documentary friction on small bug fixes and localized changes: writing `requirements.md`, `SPEC.md`, `architecture.md`, and `PLAN.md` for a 15-line fix wastes context and time without reducing risk.
- **Pure ad-hoc ODD on every task** fails on high-risk work: schema migrations, auth/tenant changes, public API contracts, payments, legal/privacy flows, and multi-session builds break silently without upfront specifications and ADRs.
- **Hybrid SDD + ODD** applies **proportional triage** (`Authorize → Explore → Classify → Execute → Verify`):
  - **ODD** governs small and medium work (read-only default, the Diff Test, single living `feature-spec.md` with verbatim quotes and delta updates).
  - **SDD** remains mandatory on high-risk, contract, compliance, and architectural changes.
  - **Guardrails never downgrade**: every deterministic hook (`Read-Before-Write`, static rules, security/legal/testing/UI checks) stays active across Tier 1, Tier 2, and Tier 3.

---

## 2. Tier 0–3 Comparison Matrix

| Dimension | Tier 0 — Read-Only | Tier 1 — ODD Inline | Tier 2 — ODD Feature-Scoped | Tier 3 — Full SDD |
|---|---|---|---|---|
| **Trigger** | Question, diagnosis, review, explanation (no edit order) | Passes Diff Test AND zero Tier 3 triggers | Multi-file / medium change beyond Diff Test AND zero Tier 3 triggers | Any Tier 3 trigger (DB schema, public API/DTO/webhook, auth/tenant/payments/secrets, legal/privacy, new module/arch/greenfield/multi-session) |
| **File Edits** | Forbidden | Allowed | Allowed | Allowed (after spec/plan approval) |
| **Spec Artifact** | None | None (prompt + `git diff` is the record) | One living file from [`templates/feature-spec.md`](../templates/feature-spec.md) | `requirements.md`, `SPEC.md`, `architecture.md`/ADRs, `PLAN.md`, phase handoffs |
| **Scope Changes** | N/A | Adjust inline diff | Delta update (edit affected clause + 1 line in `## Delta Log`) | Formal spec/plan revision + ADR if architectural |
| **Composed Skills** | `debugging` (if diagnosing), `response-protocol` | `minimal-change`, `implementation`, `testing`, `test-integrity`, `response-protocol` | `adaptive-workflow`, `minimal-change`, `implementation`, `testing`, `test-integrity`, `response-protocol` | Full SDD chain (`project-discovery` → `brainstorming`/`grill-me` → `requirements` → `specification` → `architecture` → `planning` → `phase-orchestration` → `implementation` → `testing` → audit/release) |
| **Guardrails** | Read-only checks | All matching domains active & blocking | All matching domains active & blocking (+ `odd-feature-spec-structure`) | All matching domains active & blocking |

---

## 3. Core ODD Principles Integrated

1. **Read-Only Default (Gate 1 — Authorize)**: Never edit files in response to a question, explanation, or root-cause investigation unless the user explicitly asks for changes.
2. **Discover Before Classifying (Gate 2 — Explore)**: Read the target code and callers before deciding whether a task is Tier 1, 2, or 3.
3. **The Diff Test (Gate 3 — Classify)**: A change qualifies for Tier 1 only if another engineer or fresh agent session can resume and verify it from the original prompt and `git diff` alone, and it touches zero Tier 3 triggers.
4. **Verbatim Request + Delta Updates (Tier 2)**: Quote the user's request verbatim in a `>` blockquote inside `feature-spec.md` to eliminate paraphrasing drift. When requirements shift mid-task, apply a surgical delta update and log one line in `## Delta Log` instead of regenerating the spec.
5. **Evidence-Based Verification (Gate 4 — Verify)**: Every tier ends with real foreground verification output (`test-integrity`, `test-evidence`, `response-protocol`), explicitly separating executed checks from pending or skipped ones.

---

## 4. Concrete Examples (Tier 0 to Tier 3)

### Example A — Tier 0 (Read-Only)
- **Request**: *"Why does the invoice export command time out on large CSV files?"*
- **Classification**: Question / diagnosis with no edit order → **Tier 0**.
- **Action**: Inspect the export handler and streaming/buffer code, trace the root cause using `debugging`, and report `BUG` / `ROOT CAUSE` / proposed fix via `response-protocol` without modifying any file.

### Example B — Tier 1 (ODD Inline)
- **Request**: *"Fix the off-by-one bug in the pagination helper when `page === 0` and add a unit test."*
- **Classification**: Localized fix, no schema/API/auth/compliance impact, completely understandable from the prompt + `git diff` → **Tier 1**.
- **Action**: Skip `requirements`/`specification`/`planning`; read the helper and callers, apply `minimal-change` + `implementation`, prove fail-to-pass with `testing` / `red-green.sh`, and report command output.

### Example C — Tier 2 (ODD Feature-Scoped)
- **Request**: *"Add keyboard shortcuts (`j`/`k` to navigate, `/` to focus search, `Esc` to clear) across the task list view, plus a shortcut legend modal."*
- **Classification**: Touches multiple UI components and state hooks (needs a shared checklist beyond `git diff`), but introduces no DB schema, public API contract, auth, or privacy change → **Tier 2**.
- **Action**: Create `.agents/specs/feature-keyboard-shortcuts.md` from `templates/feature-spec.md` with the verbatim request blockquote, verifiable commands, and file-linked tasks. All `ui-ux` and `testing` guardrails remain blocking. If the user later asks to change `/` to `Cmd+K`, update that single clause + task and append one row to `## Delta Log`.

### Example D — Tier 3 (Full SDD — Mandatory Escalation)
- **Request**: *"Add a webhook endpoint to process subscription renewal events and update tenant billing entitlements."*
- **Classification**: Touches external webhooks, payment/entitlement state machine, tenant isolation, and billing compliance → **Tier 3** (even if the initial handler looks small).
- **Action**: Escalate to Full SDD (`docs/sdd.md`) and activate `hardening-baseline`, `payments-security`, `tenant-isolation`, and `compliance-scoping` before writing implementation code.

---
name: phase-orchestration
description: Turn an approved plan into phases executed in separate agent sessions - one phase per session, explicit dependencies, a single writer per file set, a self-contained prompt, handoff file and validation report per phase, independent verification by the orchestrator before a phase closes, mandatory user stop points for secrets, deployments and irreversible actions, and resumption from repository state instead of conversation memory. Read after planning, before running a multi-session build.
---

# Phase Orchestration Skill

## Purpose & Scope

Run a large plan as a sequence of bounded sessions without losing control of quality or state. Long single sessions degrade (context fills, early decisions are forgotten, verification gets skipped); parallel sessions without rules overwrite each other. This skill defines how one orchestrator session cuts an approved plan into phases, writes a self-contained prompt for each, launches or hands them to separate sessions, verifies each result independently, and keeps all state in the repository so work can resume after any interruption.

It sits after Plan in the SDD lifecycle (`docs/sdd.md`): `.agents/skills/planning` decides what to build and in which order; this skill decides how that work is executed across sessions. It does not replace the per-phase skills (implementation, testing, review); each phase prompt names the ones it needs.

## When to Use

- A plan has more work than one session can finish with full verification.
- Work must run in parallel across sessions or agents.
- A project is built in stages over days or weeks, with interruptions.
- Different phases need different tools, permissions or reviewers.
- Remediation or migration programs with ordered waves (see `prompts/remediation/00-run-all.md` for a library example of one prompt per fresh session, in ordered waves, with a report per step).

## Preconditions & Inputs

- An approved plan (`.agents/skills/planning`) with milestones, dependencies and verification commands. Requirements and decisions (`docs/requirements.md`, including its decision log from `.agents/skills/grill-me`) and specifications must exist for the phases that depend on them.
- The project's native verification pipeline (format, lint, typecheck, test, build) discovered by `.agents/skills/project-discovery`, or a phase 0 that creates it.
- Knowledge of which actions require the user: secrets and credentials, deployments, payments, data migrations or deletions, external publication, account creation.
- A version-controlled working tree. The orchestrator must be able to read every file a phase produces.

## Discovery Phase

1. **Read the repository state, not the conversation**: Open `docs/plans/PLAN.md` and every `docs/phases/*/` folder that exists. The phase table and the handoff files are the source of truth for what is done.
2. **Map file ownership**: For each planned phase, list the files or directories it will write. Overlapping write sets mean the phases must run sequentially or be re-cut.
3. **Map dependencies**: For each phase, list the phases whose outputs it reads. A phase may start only when all of them are closed.
4. **Find stop points**: Mark every step that needs a secret, a deployment, an irreversible action, a paid resource or a decision not yet in the decision log.
5. **Check the verification baseline**: Run the project's verification pipeline once and record its result, so later failures can be attributed to a phase and not to pre-existing breakage.

## Workflow & Method

```mermaid
flowchart TD
    A["Approved plan"] --> B["Cut into phases: one session each"]
    B --> C["Dependencies + write sets + stop points"]
    C --> D["Write docs/plans/PLAN.md phase table"]
    D --> E["Write phase prompt.md (self-contained)"]
    E --> F["Phase session executes, writes handoff.md + validation-report.md"]
    F --> G["Orchestrator verifies independently"]
    G -- "fails" --> H["Reopen: corrective prompt to same phase"]
    H --> F
    G -- "passes" --> I["Close phase in PLAN.md"]
    I --> J{"Next phase ready? (deps closed, no stop point pending)"}
    J -- "stop point" --> K["Ask the user, record the answer"]
    K --> J
    J -- "yes" --> E
    J -- "all closed" --> L["Final integration verification"]
```

1. **Cut phases**: One phase = one session = one coherent outcome that can be verified on its own (for example "data model and migrations", "authentication", "ordering flow API"). A phase must fit in one session with room for verification; split any phase that does not.
2. **Declare dependencies and write sets**: In the phase table, give each phase its ID (`NN`, zero-padded, never renumbered), name, depends-on list, write set (paths or globs) and stop points.
3. **Single writer rule**: At any time, each file set has at most one writing session. Phases with overlapping write sets never run in parallel. Read-only sessions (review, audit) may run alongside a writer only if they do not edit.
4. **Write the phase prompt** (`docs/phases/NN-<name>/prompt.md`). It must be self-contained, because the executing session has no memory of the orchestrator's conversation. It contains:
   * goal and definition of done (observable, checkable);
   * context to read first: exact file paths (requirements, decisions, specification, previous handoffs), never "as discussed";
   * the skills to read for this phase;
   * the write set: files it may create or modify, and files it must not touch;
   * the verification commands to run and paste;
   * stop points: actions it must not perform and must instead report as pending for the user;
   * the required outputs: `handoff.md` and `validation-report.md` in the phase folder;
   * the commit and branch convention for the project (or "do not commit" when the orchestrator owns commits).
5. **Launch**: Start the phase in a fresh session (or hand the prompt to a person or another agent). Pass the prompt file itself, not a paraphrase.
6. **Phase outputs** (written by the executing session):
   * `handoff.md`: what was done, files changed, decisions taken inside the phase (and any proposed for the decision log), deviations from the prompt, known limitations, pending user actions, and what the next phase needs to know.
   * `validation-report.md`: every verification command run, with its real output excerpt, exit code and test counts as printed (`templates/validation-report.md`). Skipped stages are listed with the reason.
7. **Verify independently**: The orchestrator does not accept the report as proof. It re-runs the verification commands itself, inspects the diff against the write set, checks the definition of done item by item, and confirms that tests fail without the change where the project requires fail-to-pass evidence (`.agents/skills/test-integrity`). Any mismatch reopens the phase with a corrective prompt in the same folder (`prompt-fix-1.md`, ...), never a silent fix by the orchestrator in another phase's files.
8. **Close the phase**: Mark it closed in `docs/plans/PLAN.md` with the date and a pointer to the validation report. Only closed phases unblock dependents.
9. **Stop points**: Before any phase step that needs a secret, a deployment, an irreversible or paid action, or an unrecorded decision, stop and ask the user. Record the answer (decision log or the phase handoff) before continuing. A phase prompt never authorizes these on the user's behalf.
10. **Resume**: After any interruption, the orchestrator rebuilds state only from `docs/plans/PLAN.md`, the phase folders and the repository (diff, branches, test results). If the table and the repository disagree, the repository wins and the table is corrected with a note.
11. **Integrate**: After the last phase, run the full verification pipeline on the integrated result and record it in the plan.

## Outputs & Artifacts

- **`docs/plans/PLAN.md`**: the phase table and orchestration state:

  | Phase | Name | Depends on | Write set | Stop points | Status | Validation |
  |---|---|---|---|---|---|---|

  Status is one of `pending`, `ready`, `running`, `verifying`, `reopened`, `blocked-user`, `closed`. Plus the verification baseline, the list of pending user actions, and the final integration result.
- **`docs/phases/NN-<name>/prompt.md`**: the self-contained phase prompt (plus `prompt-fix-N.md` for reopenings).
- **`docs/phases/NN-<name>/handoff.md`**: the phase's handoff to the orchestrator and to later phases.
- **`docs/phases/NN-<name>/validation-report.md`**: real verification evidence from the phase session, followed by the orchestrator's independent verification result.

## Safe Actions & Guardrails

- **One phase, one session**: Do not chain several phases inside one executing session; the boundary is what keeps each verifiable.
- **One writer per file set**: Never run two writing sessions over overlapping paths, even briefly.
- **Self-contained prompts only**: A prompt that depends on the orchestrator's conversation ("continue as we said") is invalid.
- **Repository over memory**: State that is not written in the repository does not exist for resumption.
- **The user owns stop points**: Secrets, deployments, production data changes, deletions, payments, publication and account creation always wait for the user's explicit answer in that moment. Approval for one stop point does not extend to the next.
- **Secrets never enter prompts, handoffs or reports**: Refer to the secret by name and to where it is configured, never its value.
- **No self-certification**: A phase is not closed on its own report; the orchestrator's independent verification is required.
- **Do not edit closed phases from a later phase silently**: If a later phase must change an earlier phase's files, it is declared in its write set and noted in its handoff.

## Validation & Verification

- `docs/plans/PLAN.md` has no dependency cycles, and no two phases that can run at the same time have overlapping write sets.
- Every phase folder contains `prompt.md`, `handoff.md` and `validation-report.md` before the phase is marked closed.
- Every closed phase has the orchestrator's independent verification recorded, with commands and real exit codes.
- Every stop point has a recorded user answer before the action it guarded was taken.
- A fresh session given only the repository can state which phase is next and why.

## Failure Handling & Rollback

- **Phase verification fails**: Set the phase to `reopened`, write a corrective prompt with the failing evidence, and re-run it in a session. Do not start dependents.
- **A phase wrote outside its write set**: Reject the phase, revert only those out-of-scope edits after inspecting the diff (never discard unrelated user work), and reopen with a stricter prompt.
- **Two sessions collided on the same files**: Stop both, keep the repository state, reconcile by hand against both handoffs, and re-cut the write sets before resuming.
- **Plan proves wrong mid-flight**: Pause dependents, update the plan through `.agents/skills/planning`, add or re-cut phases with new IDs (never renumber), and note the change in `docs/plans/PLAN.md`.
- **A stop point cannot be answered** (user unavailable, third-party input missing): Mark the phase `blocked-user`, continue only with independent phases, and list the pending item in the plan.

## Success Criteria

- Every phase closed with independent, reproducible evidence.
- No lost or overwritten work between sessions.
- Any session, human or agent, can resume from the repository alone.
- No secret, deployment or irreversible action happened without the user's explicit answer at that moment.
- The integrated result passes the full verification pipeline.

## Anti-Patterns & Traps

- **Orchestrator-as-implementer**: The orchestrator fixing phase code itself, which bypasses the phase's prompt, handoff and verification.
- **Trusting the report**: Closing phases on the executing session's claim without re-running verification.
- **Conversation-memory state**: Tracking progress in chat instead of `docs/plans/PLAN.md`.
- **Mega-phases**: Phases too big to verify in one session, which reintroduces the problem this skill solves.
- **Parallel writers**: Running two sessions over the same module "because they touch different functions".
- **Implicit context**: Prompts that say "use the approach from before" instead of citing files.
- **Blanket authorization**: A phase prompt that pre-approves deployments or secret handling.
- **Renumbering phases**: Breaking references in handoffs, commits and decision logs.

## Lightweight Variant

For a plan of two or three short phases:
- Keep the phase table as a section of the implementation plan instead of a separate `docs/plans/PLAN.md`.
- Use one file per phase (`docs/phases/NN-<name>.md`) holding prompt, handoff and validation sections.
- The single writer rule, independent verification and user stop points still apply in full.

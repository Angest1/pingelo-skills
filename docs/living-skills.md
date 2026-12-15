# Living Skills: the Bidirectional Model

The library gives a project its foundations (base skills, controls, prompts). The project gives the library its lessons (how things were really built, what failed, what was accepted). This document defines how knowledge moves in both directions and how agents keep it current without human policing.

## The problem

A skill written once and never updated rots. A project that never receives the base repeats solved mistakes. Neither direction works alone: the base is generic and cannot know a repository's files, decisions and accepted risks, and a project skill alone cannot know what "complete" looks like.

## Three layers

| Layer | Lives in | Owner | Changes when |
|---|---|---|---|
| Base skills (universal procedures and guardrails) | the library, installed to `.agents/skills/<name>/` | library maintainer | a lesson is promoted upstream |
| Project skills (overlays, `metadata.kind: project`) | the project's `.agents/skills/<name>/` | the project and its agents | the code they document changes |
| Upstream candidates | `## Upstream candidates` in each project skill | project agents propose, maintainer decides | an agent learns something generic |

Two flows:

```text
library --install.sh--> project: base skills, templates, scanner, sync tool, remediation prompts
project --harvest.sh--> library: unchecked "Upstream candidates" become base changes (controls, traps, recipes)
```

Base skills are never edited in place in a project. Local knowledge goes in a project skill; the installer skips locally modified base skills and any skill name it did not install (use `--force` only deliberately).

## What a project skill records

Use `templates/project-skill.md` (a worked, anonymized example is `examples/overlay-ads.md`). The sections exist because each answers a question the next agent would otherwise rediscover:

| Section | Answers |
|---|---|
| Purpose and scope | Who gets what, where, under which policy; what is deliberately excluded |
| Files | Which paths to read or edit, and each one's responsibility (the sync tool reads this) |
| Rules | Contracts, invariants, single sources of truth, and the reason behind non-obvious constraints |
| Control coverage | For every control of the extended base skill: `met`, `partial`, `gap`, `accepted`, `n/a`, with evidence or reason |
| Accepted residual risk | Risks knowingly accepted, mitigations, who decided and when |
| Manual steps | What cannot be done from the repository, in order |
| Common errors / traps | How the subsystem is usually broken, and the checklist to extend it |
| Upstream candidates | Generic lessons for the library |

The frontmatter `description` names real files, symbols and variables, because that is what makes an agent load the skill before touching them.

## Control coverage

- `extends: <base-skill>[, <base-skill>]` links the project skill to base skills; every control ID of each extended skill gets one row.
- `met` needs evidence (a path or test name in backticks). `partial`, `gap`, `accepted` and `n/a` need a note. Rows are never deleted to hide a gap.
- `gap` rows are the project's backlog; `accepted` rows point to a decision. `bash .agents/audit/skill-sync.sh coverage` summarizes them.
- Control IDs are stable: a retired control is marked in `docs/control-ids.txt` (library), never renumbered or reused, so project coverage tables stay valid.

## Keeping skills in sync

`bash .agents/audit/skill-sync.sh <mode>` (dependency-free; run from the repository root):

| Mode | Use |
|---|---|
| `changed [--staged \| --base REF]` | Maps changed files to project skills through their Files section. A skill is handled when edited in the same change, or acknowledged with `SKILL_SYNC_ACK=name` or the commit trailer `Skill-Sync: name (reason)` |
| `refs` | Every path a skill names (Files, evidence) must exist: finds documentation that outlived its code |
| `lint` | Frontmatter, required sections, valid statuses, evidence, known control IDs, complete coverage |
| `coverage` | Counts per status and the list of gaps |

Enforcement is layered. The agent protocol in `AGENTS.md` makes it a habit, a pre-commit hook gives a warning (`skill-sync.sh changed --staged`), and CI makes it a gate (`lint --strict` and `refs --strict`). The tool reports "possibly stale", never "wrong": a human or agent decides whether behavior changed.

## Promotion: project to library

1. In each project, agents add generic lessons to `## Upstream candidates` as unchecked items: `- [ ] <base-skill>: <lesson> (evidence: ...)`.
2. The maintainer runs `bash scripts/harvest.sh ../project-a ../project-b > candidates.md`.
3. Triage each item: generic or project-specific? Verified against a primary source when it is a legal or policy claim? Already covered? Anonymize project names.
4. Apply to the base: append a control row with the next free ID (never renumber), add the fix recipe, trap and verification, update the remediation prompt, regenerate the catalog (`bash scripts/gen-catalog.sh`), run `bash scripts/validate.sh`, add a CHANGELOG entry, bump `VERSION`.
5. Mark the item `[x]` in the project skill with the library version; projects receive the change with `scripts/install.sh --target ... ` and then re-run `skill-sync.sh lint` to see the new control as a missing coverage row.

Example of one full cycle: a production AdSense skill documented that Google supports only a strict nonce CSP; promotion corrected an earlier base control and added six more (`ADS-01.15` to `ADS-01.21`).

## Adoption paths

| Situation | Path |
|---|---|
| New project | Install the base first (`install.sh`), run `compliance-scoping`, build with SDD; create a project skill the moment a feature covered by a base skill is implemented |
| Existing project without skills | Install the base, run `00-run-all`; each remediation creates the matching project skill |
| Existing project with its own skills (the project the library came from) | Install the base (project skills are left untouched), then run `30-reconcile-overlays`: classify each skill, set `extends`, fill Control coverage, list gaps and accepted risks |

## Suggested names

| Base skill | Project skill name |
|---|---|
| `google-adsense` | `ads` |
| `google-analytics`, `tracking-consent` | `analytics` |
| `seo-search-console` | `seo` |
| `rate-limiting` | `rate-limits` |
| `auth-hardening` | `auth` |
| `tenant-isolation` | `tenancy` |
| `payments-security`, `billing-disclosure` | `billing` |
| `container-vps-hardening`, `containerize-shared-host` | `deploy` |
| `privacy-program` | `privacy` |
| `test-integrity`, `test-evidence` | `tests` |
| `meta-platform` | `meta` |
| `whatsapp-embedded-signup` | `whatsapp-onboarding` |
| `whatsapp-messaging` | `whatsapp` |
| `ai-providers` | `llm` |
| `ai-chatbots` | `chatbot` |
| `destructive-operations` | `cleanup-safety` |
| `local-privilege-ipc` | the service or helper name |
| `desktop-app-hardening`, `desktop-release` | `desktop-shell` |
| `design-baseline` | `ui-design` |

One project skill per subsystem, named for the subsystem, not for the base skill. A subsystem that spans several base skills extends all of them (coverage required for each); keep that rare.

## Limits

- The sync tool matches paths; it cannot know that behavior changed. Reviewers and agents still judge.
- Coverage statuses are claims backed by evidence paths, not proofs. Tests are the proof; link them.
- A project skill describes what exists. Planned work belongs in plans and tickets.

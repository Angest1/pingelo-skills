# Remediation 38: AI chatbots (scope, disclosure, injection, tools, retrieval, handoff, evaluation)

Controls: AI-02.1 to AI-02.17 | Skill: `.agents/skills/ai-chatbots/SKILL.md` (read it first if present; otherwise follow this prompt) | Related: `37-ai-providers`, `36-whatsapp-messaging`, `16-tenant-isolation`, `32-test-integrity`

Goal: the chatbot discloses that it is AI, stays in its written scope, resists prompt injection, can only act through authorized least-privilege tools, never mixes tenants' data, hands off to humans, is bounded in cost and evaluated before each release.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/38-ai-chatbots-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide applicability: list every conversational AI (web widget, WhatsApp, email, voice, internal assistant, agents with tools, retrieval pipelines, memory). If none, stop.
2. Scope and disclosure: the written purpose and refusal rules; where users are told they talk to AI in each channel; whether a human can be reached; on WhatsApp, whether the use is the business's own support or a general-purpose assistant.
3. Injection surfaces: every source of untrusted text (user messages, retrieved documents, web pages, attachments, tool results, email); how prompts separate instructions from data; secrets in prompts or context.
4. Tools: list each tool, what it can change, who authorizes it, parameter validation, confirmation for sensitive actions, rate limits; any tool that accepts free-form SQL, shell, URLs or file paths.
5. Retrieval and memory: tenant and permission filtering at query time, namespaces, deletion propagation, cross-user memory.
6. Data: PII and card-number handling, transcripts retention, access, export and deletion, minors.
7. Behavior: groundedness for prices, policies, legal or medical content; commitments the bot can create; handoff triggers; conversation bounds (turns, tokens, idle, per-conversation cost); multilingual behavior; crisis handling.
8. Quality: evaluation and red-team sets, thresholds, release gate, monitoring, incident process and kill switch; how unit tests treat the model client.

## Step 2: Report

Write `.agents/remediation-reports/38-ai-chatbots-<YYYY-MM-DD>.md` with a table per control, an injection test log and the planned changes.

## Step 3: Fix

1. Write or update the scope document and enforce it (refusals, escalation); for WhatsApp, report a general-purpose design as a blocking finding for the owner.
2. Add application-sent disclosure at the start of every conversation in each channel, stored with the conversation, with a path to a human.
3. Harden prompts: instructions in the system message, retrieved and tool text inside delimited data blocks, no secrets or credentials in context, output filtering; do not rely on instructions alone.
4. Build a tool gateway: the model proposes a call; the server validates parameters against a schema, authorizes with the user's identity, asks for confirmation on sensitive or irreversible actions and executes; remove or narrow tools that take free-form commands.
5. Isolate retrieval and memory: tenant and permission filters inside the retrieval layer, namespaced indexes, deletion that reaches embeddings, caches and summaries.
6. Ground answers: policies, prices, availability and similar facts come from approved sources or system tools with citations; add a "do not know" path; commitments are created only by validated system actions.
7. Add handoff states and triggers, summaries for agents, business-hours behavior and silence of the bot during takeover.
8. Bound conversations: maximum turns and tokens, idle timeout, per-user rate limits, per-conversation cost caps, spam and abuse handling.
9. Minimize and redact PII in transcripts and analytics; detect and refuse card numbers; apply retention, export and deletion; apply the age policy and a crisis path where relevant.
10. Evaluate: create versioned evaluation and red-team sets per language (accuracy, groundedness, safety, injection, jailbreak, refusals), run them in CI or on a schedule with thresholds as a release gate, and add production failures as cases; make unit tests use deterministic model fakes.
11. Record the implementation in a project skill (`.agents/skills/chatbot/SKILL.md`, `extends: ai-chatbots`) with control coverage and the accepted risks.

## Step 4: Verify

- Injection suite: hidden instructions in documents, web pages, attachments and tool results do not change behavior or reveal the system prompt.
- Two-tenant test: no cross-tenant content appears in answers.
- A sensitive tool call without confirmation or permission is refused; loops and long chats stop at the caps.
- Disclosure and handoff work end to end in every channel.

## Human actions required

- Approve the scope, the disclosure wording per market and the handoff SLA; legal review of disclosure and transcript retention.
- Sign off the red-team results and the release thresholds.
- Decide the accepted risks listed in the project skill.

## Done when

The bot is disclosed, scoped, injection-tested, limited to authorized tools, tenant-isolated, bounded, evaluated per language and monitored, with a kill switch and a project skill that records it.

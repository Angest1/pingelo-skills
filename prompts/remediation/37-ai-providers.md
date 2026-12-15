# Remediation 37: AI providers (surface and tier, keys, data, retention, cost, models, evals)

Controls: AI-01.1 to AI-01.16 | Skill: `.agents/skills/ai-providers/SKILL.md` and `providers.md` (read them first if present; otherwise follow this prompt) | Tool: `.agents/audit/scan.sh ai`

Goal: every model call goes through a server-side gateway on an approved provider surface and tier, with minimized data, deliberate retention and region settings, cost and abuse caps, pinned and evaluated models, and no provider key outside the server.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/37-ai-providers-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide applicability: run `bash .agents/audit/scan.sh ai`. If no LLM, embedding, speech or image provider is used or planned, report "not applicable" and stop.
2. Inventory use cases: for each, the provider and access surface (for example Gemini API key versus Vertex AI, OpenAI API, another), tier (free or billed), model id, region or endpoint, data classes sent, whether minors' data can be involved, where the call happens (server or client), and the key or identity used.
3. Keys and identities: where provider keys live; any in the repository, client bundles, mobile apps or logs (`scan.sh secrets`, `scan.sh ai`); whether service accounts or workload identity could replace Google keys; per-environment and per-project separation; spend limits.
4. Data and retention: what leaves (redaction, minimization), provider no-training and retention settings, caching, stateful features (stored responses, files, threads), zero-retention requirements, residency requirements and the endpoints used.
5. Cost and abuse: token caps, timeouts, concurrency, per-tenant quotas, budget alerts and hard caps, rate limits on endpoints that trigger model calls.
6. Model governance: pinned ids or floating aliases, deprecation dates, fallback model or provider, kill switch, upgrade process.
7. Quality: multilingual evaluation sets per language, structured-output validation, evaluation in CI, how unit tests handle the model client.
8. Observability and logging of prompts and outputs; contracts (DPA, sub-processors, privacy policy), EU AI Act and automated-decision considerations.

## Step 2: Report

Write `.agents/remediation-reports/37-ai-providers-<YYYY-MM-DD>.md` with a table per control, the provider inventory and the planned changes.

## Step 3: Fix

1. Create `docs/ai/providers.md` from the inventory (use case, data classes, provider and surface, model, region, retention and training posture, DPA, owner, date).
2. Move any browser-side or mobile-side provider call behind a server endpoint; remove public env prefixes and `dangerouslyAllowBrowser`; rotate exposed keys (`08-secrets-scan`).
3. Introduce a single `LlmClient` gateway that owns model ids (configuration), timeouts, retries with jitter, token caps, redaction, cost metering, logging, circuit breaker and kill switch; migrate all features to it.
4. Put production on an approved surface and tier (billed key or Vertex AI for Gemini, project-scoped keys for OpenAI); replace long-lived Google keys with service accounts where possible; set region or endpoint to meet residency.
5. Apply data minimization and redaction before sending; block credentials and special-category data; respect the age policy for minors.
6. Add per-tenant and per-user quotas, rate limits on model-triggering endpoints, and budget alerts with hard caps.
7. Pin model ids, record deprecation dates, add a fallback and an upgrade procedure gated by the evaluation suite.
8. Validate structured outputs with schemas; handle refusals, truncation and malformed output; encode outputs for their destination.
9. Create a multilingual evaluation set per target language (native-speaker expectations), wire it into CI or a schedule, and make unit tests use deterministic fakes of the model client (see `32-test-integrity`).
10. Record the implementation in a project skill (`.agents/skills/llm/SKILL.md`, `extends: ai-providers`) with control coverage.

## Step 4: Verify

- `scan.sh ai` and `scan.sh secrets` show no HIGH findings in changed files; no provider call remains in client code.
- A load test reaches quotas and caps without runaway cost; the budget alert fires in staging.
- The evaluation suite passes per language; switching to the fallback keeps it above threshold.

## Human actions required

- In provider consoles: billing tier, project keys and spend limits, data retention and zero-retention requests, region settings, member access with MFA.
- Sign DPAs and update the privacy policy's processor list; decide residency and retention requirements.
- Approve evaluation thresholds and the fallback provider.

## Done when

Every model call passes through the gateway on an approved surface with caps and redaction, keys are server-side only, models are pinned and evaluated per language, and the provider register is current.

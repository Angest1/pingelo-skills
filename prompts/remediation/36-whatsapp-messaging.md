# Remediation 36: WhatsApp messaging (opt-in, windows, templates, cost, policy)

Controls: MET-03.1 to MET-03.15 | Skill: `.agents/skills/whatsapp-messaging/SKILL.md` (read it first if present; otherwise follow this prompt) | Related: `04-email-unsubscribe` (opt-in and opt-out), `34-meta-platform`, `38-ai-chatbots`

Goal: every WhatsApp message is sent with recorded opt-in, inside the allowed window or through an approved template, with cost under control, status tracking, safe media handling and a human handoff, and the use stays inside WhatsApp's policies, including the ban on general-purpose AI assistants.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/36-whatsapp-messaging-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide applicability: run `bash .agents/audit/scan.sh meta`; list every code path that sends or receives WhatsApp messages. If none, stop.
2. Opt-in and opt-out: how consent is captured (source, timestamp, wording version), stored and checked before business-initiated sends; opt-out keywords per language; suppression behavior.
3. Windows and templates: is the 24-hour window checked server-side? Template registry, categories, approval statuses, variables, languages; any "utility" templates with promotional content.
4. Quality and limits: monitoring of quality rating and messaging tier; throttling; campaign pause rules.
5. Cost: current spend model by category and country; whether the October 2026 changes (billed service messages and in-window utility templates, partner-reported free allowance of 1,000 service messages per number per month) are modelled; AI reply volume; budgets and caps.
6. Sending integrity: idempotency per send intent, status webhook handling (sent, delivered, read, failed), error classification.
7. Content and data: policy compliance of templates and flows, media handling (size, type, antivirus, private storage, prompt download), retention and deletion of messages and media.
8. Human handoff, business hours, display name and number registration, language handling.
9. Product-design review: is the WhatsApp use the business's own customer service or notifications, or a general-purpose AI assistant offered as the primary functionality?

## Step 2: Report

Write `.agents/remediation-reports/36-whatsapp-messaging-<YYYY-MM-DD>.md` with a table per control, a cost-model summary and the planned changes.

## Step 3: Fix

1. Add the contacts and windows tables and a single `WhatsAppSender` that refuses business-initiated sends without opt-in and free-form sends outside the 24-hour window.
2. Create the template registry with category, language, variables, approval status and owner; make CI fail when code references an unregistered template; correct misclassified templates.
3. Implement opt-out handling (keyword table per locale, global suppression checked before every business-initiated send) and record opt-in with source and wording.
4. Add the message ledger with idempotency keys and status updates from webhooks; classify failures; avoid blind retries.
5. Add throughput control, quality monitoring hooks and campaign pause rules; add cost estimation before bulk sends, per-tenant budgets and alerts.
6. Harden media and inbound content handling: limits, antivirus, private storage, prompt download, retention schedule, export and deletion.
7. Add the handoff states and business-hours behavior.
8. If the design review finds a general-purpose assistant, stop and report it as a blocking finding for the owner (do not code around it).
9. Record the implementation in a project skill (`extends: whatsapp-messaging`) with control coverage.

## Step 4: Verify

- Tests: free-form send 25 hours after the last inbound is refused; template send without opt-in is refused; an opt-out suppresses later sends; duplicate intent produces one provider call; duplicate status webhook changes nothing.
- The next monthly cost report is compared with the model; differences are explained in the report.

## Human actions required

- In Meta Business Manager: confirm template approvals and categories, review quality rating and limit tier, check policy notices, review the current pricing page for each market.
- Legal review of the opt-in text and the template contents for the target markets.
- Owner decision on the AI design review result.

## Done when

No message can be sent without opt-in or outside the allowed window, costs are modelled and capped, status and media handling are safe, and the WhatsApp use case complies with the Business Solution Terms.

# Remediation 00: Orchestrator (scope, order and consolidated report)

Skills: `.agents/skills/compliance-scoping/SKILL.md`, `.agents/skills/compliance-gate/SKILL.md`

Goal: bring an existing project under the guardrail packs in a safe order, one prompt per fresh agent session, then produce one consolidated report.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/00-run-all-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Scope (this session)

1. Discover the stack and features from code (`project-discovery` skill if installed) and run `bash .agents/audit/scan.sh all` for a baseline.
2. Create `docs/compliance-profile.md` from `.agents/templates/compliance-profile.md`. Ask the human at most 8 closed questions for facts code cannot reveal: target countries, minors plausible, B2B or B2C, legal entity and country, marketing email or SMS, user uploads, ads or analytics, employee or driver monitoring. Mark unknowns as applicable.
3. Fill the applicability table: for each guardrail skill decide applies, not applicable (with reason).
4. Write `.agents/remediation-reports/00-scope-<YYYY-MM-DD>.md` containing the applicable prompt list in run order.

## Step 2: Run order (each in a fresh session; paste the prompt file, do not paraphrase)

Wave 1, urgent exposure: `08-secrets-scan`, `09-env-exposure`, `25-supply-chain`.
Wave 2, attack surface: `07-rate-limiting`, `10-input-payload`, `15-auth-session`, `16-tenant-isolation`, `17-endpoint-inventory`.
Wave 3, platform: `14-web-hardening`, `18-storage-uploads`, `21-cache-sse`, `22-payments-webhooks`, `19-logging-audit`.
Wave 4, legal and privacy: `01-age-gate`, `02-third-party-assets`, `03-tracking-session-replay`, `04-email-unsubscribe`, `05-subscription-disclosure`, `06-dmca-ip-licenses`, `12-privacy-program`, `13-legal-pages-clickwrap`.
Wave 5, operations and clients: `23-container-traefik-vps`, `26-origin-lockdown` (only if a CDN or WAF fronts the site), `20-monitoring-backups-incident`, `24-android-hardening`.
Wave 5b, data loss (any project with cleanup, purge, bulk delete or retention code): `40-destructive-operations`.
Wave 5c, desktop (only if the project ships a desktop app): `41-desktop-app-hardening`, `42-local-privilege-ipc` (only with elevation, services or local channels), `43-desktop-release`.
Wave 5e, games (only if the project is a game): `52-web-game-dev` for Three.js or WebGL, `53-desktop-game-dev` for Rust and Bevy, `54-godot-game` for Godot, `55-unreal-game` for Unreal Engine, then `56-procedural-game-pipeline` if its assets are made by code.
Wave 5d, interface (only if the project has a UI): `39-design-baseline`.
Wave 3b, quality (run early: every later fix needs honest tests): `32-test-integrity`, then `33-test-evidence`.
Wave 3c, integrations (only if the profile lists Meta, WhatsApp or AI providers or chatbots; consent and secrets waves first): `34-meta-platform`, `35-whatsapp-embedded-signup`, `36-whatsapp-messaging`, `37-ai-providers`, `38-ai-chatbots`.
Wave 6, growth (only if the profile lists analytics, ads or public indexable pages; run after the legal wave so consent exists first): `27-google-analytics`, `28-google-adsense`, `29-seo-search-console`.
Wave 7, overlays (once the waves above are done, and again after later changes): `30-reconcile-overlays` records how the project implements each base skill with a control coverage table. Library maintainers also run `31-harvest-upstream` in the library repository.
Final: `11-full-security-audit`.

Skip prompts marked not applicable in the profile. Do not run two prompts that edit the same files at once.

## Step 3: Consolidate (last session)

1. Read every report in `.agents/remediation-reports/`.
2. Produce `.agents/remediation-reports/00-summary-<YYYY-MM-DD>.md` with: verdict per skill (pass, accepted risk, fail, not applicable), open Critical and High findings with owner and date, the full list of Human actions required, and the next audit date (quarterly or on major change).
3. Update the "Status" column of `docs/compliance-profile.md`.

## Done when

Every applicable guardrail has a recorded status, no Critical is open, and the human action list is complete and assigned.

# Remediation Prompts

One prompt per control group. Each prompt analyzes an existing project, writes a report, applies minimal fixes and verifies. They are designed to be pasted into an IDE agent session (Claude Code, Codex, Gemini, Cursor) as-is.

## Where they live

- In the library: `prompts/remediation/` (tracked).
- In a project: `.agents/remediation/` (copied by `scripts/install.sh --remediation`, listed in the project's `.gitignore` together with `.agents/remediation-reports/`). They are working material, not project source.

## How to use

1. Install: `scripts/install.sh --target ../project --packs all --remediation` (Git Bash, WSL, macOS or Linux).
2. Open a fresh agent session in the project and paste `00-run-all.md`; it scopes the project and gives the run order.
3. Run each following prompt in its own fresh session (keeps context small and reports separate).
4. Review the diffs and the report; do the "Human actions required" yourself (key rotation, registrations, counsel review).
5. Re-run the relevant prompt after major changes; run `11-full-security-audit.md` at the end.

## Index

| File | Control group | Skill |
|---|---|---|
| `00-run-all.md` | scope, order, consolidated report | `compliance-scoping`, `compliance-gate` |
| `01-age-gate.md` | LEG-01 | `age-gate` |
| `02-third-party-assets.md` | LEG-02 | `third-party-privacy` |
| `03-tracking-session-replay.md` | LEG-03 | `tracking-consent` |
| `04-email-unsubscribe.md` | LEG-04 | `email-compliance` |
| `05-subscription-disclosure.md` | LEG-05 | `billing-disclosure` |
| `06-dmca-ip-licenses.md` | LEG-06 | `ip-dmca` |
| `07-rate-limiting.md` | SEC-02 | `rate-limiting` |
| `08-secrets-scan.md` | SEC-01 (find and rotate) | `secrets-hygiene` |
| `09-env-exposure.md` | SEC-01 (env, frontend, git, images) | `secrets-hygiene` |
| `10-input-payload.md` | SEC-03 | `input-hardening` |
| `11-full-security-audit.md` | all SEC and OPS | `hardening-baseline`, `security-audit` |
| `12-privacy-program.md` | LEG-07 | `privacy-program` |
| `13-legal-pages-clickwrap.md` | LEG-08 | `legal-pages-consent` |
| `14-web-hardening.md` | SEC-05 | `web-hardening` |
| `15-auth-session.md` | SEC-04 | `auth-hardening` |
| `16-tenant-isolation.md` | SEC-06 | `tenant-isolation` |
| `17-endpoint-inventory.md` | SEC-07 | `endpoint-inventory` |
| `18-storage-uploads.md` | SEC-08 | `storage-uploads` |
| `19-logging-audit.md` | SEC-09 | `logging-audit` |
| `20-monitoring-backups-incident.md` | OPS-02 | `monitoring-incident` |
| `21-cache-sse.md` | SEC-10 | `cache-realtime` |
| `22-payments-webhooks.md` | SEC-11 | `payments-security` |
| `23-container-traefik-vps.md` | OPS-01 | `container-vps-hardening` |
| `24-android-hardening.md` | OPS-03 | `android-hardening` |
| `25-supply-chain.md` | SEC-12 | `supply-chain-hygiene` |
| `26-origin-lockdown.md` | OPS-01.13 to OPS-01.18 | `container-vps-hardening` |
| `27-google-analytics.md` | ANA-01 | `google-analytics` |
| `28-google-adsense.md` | ADS-01 | `google-adsense` |
| `29-seo-search-console.md` | SEO-01 | `seo-search-console` |
| `32-test-integrity.md` | TST-01 | `test-integrity` |
| `33-test-evidence.md` | TST-02 | `test-evidence` |
| `34-meta-platform.md` | MET-01 | `meta-platform` |
| `35-whatsapp-embedded-signup.md` | MET-02 | `whatsapp-embedded-signup` |
| `36-whatsapp-messaging.md` | MET-03 | `whatsapp-messaging` |
| `37-ai-providers.md` | AI-01 | `ai-providers` |
| `38-ai-chatbots.md` | AI-02 | `ai-chatbots` |
| `39-design-baseline.md` | DSN-00 | `design-baseline` |
| `40-destructive-operations.md` | OPS-04 | `destructive-operations` |
| `41-desktop-app-hardening.md` | DSK-01 | `desktop-app-hardening` |
| `42-local-privilege-ipc.md` | DSK-02 | `local-privilege-ipc` |
| `43-desktop-release.md` | DSK-03 | `desktop-release` |
| `44-ui-ux-core.md` | DSN-01 | `ui-ux-core` |
| `45-ui-motion-ergonomics.md` | DSN-02 | `ui-motion-ergonomics` |
| `46-ui-anti-slop-audit.md` | DSN-03 | `ui-anti-slop-audit` |
| `47-mobile-nav-menu.md` | DSN-04 | `mobile-nav-menu` |
| `48-social-hub.md` | DSN-05 | `social-hub` |
| `49-ai-crawlers-geo.md` | SEO-02 | `ai-crawlers-geo` |
| `50-rust-web-stack.md` | OPS-05 | `rust-web-stack` |
| `51-machine-budget.md` | OPS-06 | `machine-budget` |
| `52-web-game-dev.md` | GAM-01 | `web-game-dev` |
| `53-desktop-game-dev.md` | GAM-02 | `desktop-game-dev` |
| `54-godot-game.md` | GAM-03 | `desktop-game-dev` |
| `55-unreal-game.md` | GAM-04 | `desktop-game-dev` |
| `56-procedural-game-pipeline.md` | GAM-05 | `procedural-game-pipeline` |
| `30-reconcile-overlays.md` | project skills vs base controls | `skill-maintenance` |
| `31-harvest-upstream.md` | library maintenance: promote upstream candidates | `skill-maintenance` |

## Two special prompts

- `30-reconcile-overlays.md` connects a project's own skills to the base library (documentation only). Run it once per project after installing the base, and again after remediation waves.
- `31-harvest-upstream.md` is run in the library repository, not in a project, to promote lessons collected with `scripts/harvest.sh`.

## Safety notes

- Reports can contain vulnerability details. Never commit `.agents/remediation-reports/`.
- Prompts instruct agents not to commit, not to run destructive commands and to leave provider-side actions to you.
- Legal text produced by an agent is a draft for counsel, not legal advice.

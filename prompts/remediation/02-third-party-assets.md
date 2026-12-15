# Remediation 02: Third-party requests, fonts and CDNs

Controls: LEG-02.1 to LEG-02.9 | Skill: `.agents/skills/third-party-privacy/SKILL.md`

Goal: no visitor IP or data leaves to a third party without need, disclosure and (where non-essential) consent. Fonts, scripts, icons and embeds are self-hosted.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/02-third-party-assets-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh third-party` on source, then build the project and run it on the build output.
2. Run the app headlessly (Playwright or equivalent, or browser devtools) on home, sign-up, main app screen, legal pages and one error page with a clean cache; export the list of distinct hosts contacted.
3. Check CSS files inside dependencies for `@import url(https://...)`, email templates and PDFs for hotlinked images, `index.html` for preconnect hints to third parties.
4. Android: inspect manifest and Gradle for auto-initializing SDKs (Firebase, ads, Google Fonts provider, Maps).
5. Produce `docs/third-parties.md`: host, purpose, data sent, region, legal basis, essential or not, DPA link.

## Step 2: Fix

1. Fonts: switch to self-hosted files (`@fontsource/*`, a build-time font loader that serves from your origin, or local WOFF2 with `@font-face` and `font-display: swap`). Remove stylesheet links to Google Fonts, Typekit and icon kits.
2. Public CDNs for JS or CSS: install the package and bundle it. If a CDN must remain, add SRI and list it as a processor.
3. Embeds: YouTube nocookie with a click-to-load facade; remove social widgets and Gravatar.
4. Captcha or bot protection: keep only with disclosure and consent logic, or replace with a self-hosted proof-of-work.
5. Map tiles, glyphs, sprites, geocoding: proxy or self-host where feasible; otherwise document as processors in the privacy policy.
6. Remove `preconnect` and `dns-prefetch` hints to hosts you removed.
7. Add a CI test (Playwright request log) that fails when an unlisted external host is requested before consent.

## Step 3: Verify

- `scan.sh third-party` shows no HIGH findings on source or build output.
- The request-log test passes; the host list equals `docs/third-parties.md`.
- Visual check: fonts render correctly offline.

## Human actions required

- Add remaining processors to the privacy policy and sign DPAs where personal data is shared.

## Done when

The first page load makes requests only to your own domains plus documented, justified processors.

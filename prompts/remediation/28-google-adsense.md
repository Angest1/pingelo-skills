# Remediation 28: Google AdSense policy and consent

Controls: ADS-01.1 to ADS-01.21 | Skill: `.agents/skills/google-adsense/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: AdSense appears only where policy allows, behind a Google-certified consent platform for EEA, UK and Swiss visitors, with `ads.txt`, safe placements, invalid-traffic safeguards and no layout damage.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/28-google-adsense-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide whether ads should exist at all: AdSense is for content websites. Application dashboards, login-only products and mobile apps are not good fits (mobile apps use the mobile ads SDK, see `24-android-hardening`). If ads exist but should not, report it and propose removal.
2. Run `bash .agents/audit/scan.sh adsense` (static) and, for a live site, `bash .agents/audit/scan.sh adsense https://<domain>`.
3. List every template and route that renders ad code or auto ads; classify each page: content page (original publisher content), or non-content page (404, login, registration, checkout, thank-you, empty, redirect, dashboard).
4. Consent: which platform is in use; is it on Google's list of certified platforms and integrated with the TCF; does a single decision drive the cookie banner and the ad requests; what happens when consent is rejected; test from an EEA-like session.
5. Age policy: does the site have a child-directed or under-age handling path tied to `01-age-gate`?
6. Placement and layout: ad positions near buttons or links, mimicry of navigation, mobile spacing, reserved space, lazy loading; measure layout shift with and without ads.
7. Environments: do development and staging load live ad units or share the production account traffic?
8. `robots.txt` rules for `Mediapartners-Google`; CSP rules for ad hosts; privacy policy and cookie policy text about ads.

## Step 2: Fix

1. Remove ad code from non-content pages and from base layouts; render the ad component only in content layouts.
2. Publish `ads.txt` at the domain root (text/plain, 200, no cross-host redirect) with the exact line from the account; keep the publisher id in configuration, not in scattered templates.
3. Integrate a Google-certified TCF consent platform (or Google's own consent messaging in AdSense) with the existing banner; do not request personalized ads before consent in the EEA, UK and Switzerland; define the fallback to non-personalized or limited ads.
4. Apply child-directed and under-age settings from the age policy using the settings and tag parameters Google documents.
5. Fix placements: clear separation from interactive elements, no navigation mimicry, reserved slot sizes, lazy loading below the fold.
6. Test mode or no ad code in development and staging; never load production ad units there.
7. Robots: ensure the AdSense crawler is allowed on ad pages; do not put ads on login-protected pages.
8. CSP: on documents that carry ads use Google's strict policy guidance (nonce on every script tag, `'strict-dynamic'`, no host allowlists), tested first in report-only mode, `no-store` without ETag; keep the default CSP elsewhere. Update `docs/third-parties.md`, the cookie policy and the privacy policy (Google and partner cookies, opt-out information).
9. Audience and lifecycle: decide eligibility on the server (ads, ads-free, unresolved), define one sensitive-route list, reload the document when audience, consent or route stops allowing ads, keep a single off-by-default switch, disable preview placeholders in production, and keep a placement registry.
10. Record the implementation in the project's overlay skill (`.agents/skills/ads/SKILL.md` from `.agents/templates/project-skill.md`, `extends: google-adsense`) with the control coverage table and the accepted residual risk (see `30-reconcile-overlays`).
11. Add a short runbook: who watches the policy center and what to do on a warning.

## Step 3: Verify

- `ads.txt` fetched with `curl -sI` returns 200 and `text/plain`; the AdSense site status shows it found.
- Consent rejected in an EEA-like session: no personalized ad request.
- No ad markup in 404, login, registration, checkout and dashboard templates.
- Lab layout shift on ad pages within budget; CSP violations absent in the console.
- Re-run `scan.sh adsense`; paste before and after output.

## Human actions required

- In the AdSense account: enable 2-step verification, confirm site ownership and status, review the policy center, set sensitive-category and ad-balance preferences, choose and configure the consent platform, confirm the ads.txt status.
- Never click your own ads or ask others to; keep test traffic off live units.
- Counsel reviews privacy text for ads and the consent flow for target markets.

## Done when

Ads render only on policy-compliant content pages, consent behaves correctly per region, `ads.txt` is valid, and the policy center is clean or has an owner and a response plan.

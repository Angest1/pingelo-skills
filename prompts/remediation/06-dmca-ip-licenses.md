# Remediation 06: DMCA agent, takedown flow and asset licenses

Controls: LEG-06.1 to LEG-06.9 | Skill: `.agents/skills/ip-dmca/SKILL.md`

Goal: if users can publish content, have a registered DMCA agent and a takedown process; for everything you ship, have a license record and required attributions.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/06-dmca-ip-licenses-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh dmca`. Decide whether the product hosts user-submitted content that others can see (images, logos, notes, comments, shared routes with names or photos). Private-only storage is lower risk but still note it.
2. Inventory assets: files under `public`, `assets`, `resources`, `app/src/main/res`, fonts, icons, images, videos, audio, 3D models. For each: source, license, attribution duty, proof. Flag anything of unknown origin.
3. Inventory data and map attribution: map style and tiles, geocoding provider, OpenStreetMap data, GTFS feeds, other open data. Record license, commercial and ad-supported use permissions, and whether attribution is displayed in the UI.
4. Dependency licenses: run the package manager license listing and flag AGPL, GPL, SSPL and non-commercial terms.
5. List brand assets and third-party logos used (payment badges, store badges) and check usage rules.

## Step 2: Fix

1. Create `docs/licenses/assets.md` with one row per asset or asset group; remove or replace anything with unknown or incompatible licensing. Do not ship reference images that were supplied only for style inspiration.
2. If UGC exists: create `/legal/dmca` with agent name, postal address, email, phone, notice requirements and counter-notice process; add a repeat-infringer policy to the Terms; add a `takedowns` table and an admin action that disables content without deleting evidence; add a report-content control.
3. Add visible attribution for maps and data (OpenStreetMap contributors, providers, GTFS agencies) in the web map and in an in-app credits screen.
4. Add a CI license check with an allowlist and a documented exceptions file.
5. Add the footer link to the DMCA page and any required credits page.

## Step 3: Verify

- Every shipped asset has an inventory row; spot check ten random files.
- Attribution visible at all zoom levels and on mobile.
- CI license check fails on a deliberately disallowed test package, then is reverted.

## Human actions required

- Register the designated agent at the US Copyright Office directory (fee of 6 USD, renew every 3 years, calendar the renewal) using a durable role address.
- Trademark and domain clearance in target markets; confirm ad-supported use of each GTFS dataset with the publisher or its license text.

## Done when

No unlicensed asset ships, required attributions are visible, and (if UGC exists) the agent is registered and published with a working takedown flow.

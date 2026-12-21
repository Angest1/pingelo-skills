# Remediation 48: Floating Social & Contact Hub

Controls: DSN-05.1 to DSN-05.15 | Skill: `.agents/skills/social-hub/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: replace floating chat bubbles, vendor chat widgets and scattered social links with the standard hub: plain links in a fixed bottom-right dock, configured server-side, accessible names, 44 px targets, contrast-safe brand colors, no third-party scripts, never covering content, banners or menus.

## Operating rules

- Existing project: smallest possible diffs, no new dependency.
- Removing a vendor widget script is in scope; changing consent tooling is not (use `tracking-consent`).
- Order: analyze (read-only) -> write the report -> fix -> verify.
- Write the report to `.agents/remediation-reports/48-social-hub-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. Never commit that folder.

## Step 1: Analyze (read-only)

1. Find every floating contact element, widget script and hard-coded social URL; record failing DSN-05 controls with file and line.
2. Capture the first-load network log and contrast values for each brand color.

## Step 2: Fix

Adopt the skill's markup and styles, move channel values to configuration with validation, remove widget scripts, and hide the hub on admin, login and print.

## Step 3: Verify

- No third-party request before a click; accessible names and 44 px targets measured; contrast >= 3:1 per item.
- Screenshots at 390 px and 1440 px with the consent banner and the mobile menu open; reduced-motion render.

## Done when

Every `DSN-05.1` to `DSN-05.15` control is verified with code or rendered evidence.

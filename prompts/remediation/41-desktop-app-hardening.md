# Remediation 41: Desktop app hardening (policy, bridge, capabilities, local data)

Controls: DSK-01.1 to DSK-01.16 | Skill: `.agents/skills/desktop-app-hardening/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: the interface is treated as hostile: strict content policy, narrow bridge, minimal capabilities and native-side validation.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first. Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/41-desktop-app-hardening-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do goes under "Human actions required", never silently skipped.

## Step 1: Analyze (read-only)

1. Read the shell configuration, window creation, capabilities, plugins and protocol scopes.
2. Inventory the bridge commands: arguments, resource reached, where it is validated and authorized, payload bounds, thread.
3. List external processes, local files, stored secrets, network destinations, deep links and command-line arguments.
4. Check the release build for developer tools, debugging ports and test commands.

Write the report with one row per control: status, evidence, severity.

## Step 2: Fix

1. Set the content security policy; adapt inline scripts and styles; test the packaged build in every view.
2. Deny navigation and new windows; open external links in the system browser after scheme validation.
3. Split generic commands into narrow ones; validate and bound arguments natively; remove unused commands and plugins.
4. Make local writes atomic and validated on load; move secrets to the system credential store.
5. Add a contract test between both sides of the bridge.

## Step 3: Verify

- No policy violation in normal use of the packaged build; injected script and remote fetch blocked.
- Hostile arguments rejected natively (tests).
- Corrupted local data is rebuilt.
- Record the implementation in the project skill that extends `desktop-app-hardening` (control coverage table) and run `skill-sync.sh lint`.

## Human actions required

- Approve any command that must keep broad access.
- Approve the list of network destinations.

## Done when

Every DSK-01 control has a status with evidence.

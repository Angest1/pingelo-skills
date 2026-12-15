# Remediation 43: Desktop release (one build path, fresh artifacts, signing, CI)

Controls: DSK-03.1 to DSK-03.13 | Skill: `.agents/skills/desktop-release/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: the file the user runs is provably built from the current source, with its dependencies, by one documented command.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first. Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/43-desktop-release-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do goes under "Human actions required", never silently skipped.

## Step 1: Analyze (read-only)

1. Find every build path (scripts, bundler hooks, CI, docs) and package manager; compare with the lockfile.
2. Compare hashes and dates of the delivered copy, the build output and the source; list imported libraries and what ships with them.
3. Check version and revision identity, signing, checksums, update mechanism, installer scope and uninstall.
4. Check CI: operating systems, release build, pinned actions, token permissions.

Write the report with one row per control: status, evidence, severity.

## Step 2: Fix

1. Unify on the declared package manager with a frozen install and a pinned version.
2. Make the delivery step verify hashes and detect a running target; document it where agents read it.
3. Ship missing runtime libraries; pin actions by commit with least-privilege permissions.
4. Expose version and revision from one source; generate checksums in the build.

## Step 3: Verify

- Hash equality between build output and delivered copy.
- The packaged artifact starts outside the repository and completes a smoke test.
- CI is green, including the release build.
- Record the implementation in the project skill that extends `desktop-release` (control coverage table) and run `skill-sync.sh lint`.

## Human actions required

- Obtain a signing certificate or service.
- Decide the distribution channel and update policy.

## Done when

One command produces a verified artifact and every DSK-03 control has a status with evidence.

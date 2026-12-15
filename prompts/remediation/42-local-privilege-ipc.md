# Remediation 42: Local privilege and IPC (elevation, services, pipes, sockets)

Controls: DSK-02.1 to DSK-02.16 | Skill: `.agents/skills/local-privilege-ipc/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: no other local program, user or remote machine can use the privileged component to gain rights or data.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first. Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/42-local-privilege-ipc-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do goes under "Human actions required", never silently skipped.

## Step 1: Analyze (read-only)

1. Inventory everything that runs with more rights than its caller, its account, location, imports and who can write each directory.
2. Read channel creation, access list, exclusivity, remote access, timeouts, instance limits, and how each side identifies the other.
3. Read the protocol: operations, limits, validation, authorization of the final resource, versioning.
4. Read install, upgrade, uninstall and every argument that crosses an elevation boundary.
5. Do not exploit anything on the machine: prove findings from permissions, imports and code, or in a disposable virtual machine.

Write the report with one row per control: status, evidence, severity.

## Step 2: Fix

1. Move privileged files to an administrator-only location or replace the inherited permissions, checking the owner; remove imports resolved from writable places.
2. Claim the channel exclusively, refuse remote clients, grant least rights, authenticate both peers.
3. Add timeouts, concurrency limits and frame bounds; remove generic operations.
4. Make install, upgrade and uninstall verify each step and report failures.
5. Add protocol and access-list tests, proven fail-to-pass.

## Step 3: Verify

- A standard account cannot write beside the privileged binary.
- Name squatting, silent clients, oversized and unknown frames fail safely.
- Uninstall leaves nothing behind and reinstall works.
- Record the implementation in the project skill that extends `local-privilege-ipc` (control coverage table) and run `skill-sync.sh lint`.

## Human actions required

- Approve elevation prompts needed to migrate existing installations.
- Remove the old installation on machines that already have it.

## Done when

No Critical DSK-02 control is open and existing installations have a migration path.

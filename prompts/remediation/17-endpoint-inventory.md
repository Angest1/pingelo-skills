# Remediation 17: Endpoint inventory and cleanup

Controls: SEC-07.1 to SEC-07.10 | Skill: `.agents/skills/endpoint-inventory/SKILL.md`

Goal: know every route, make routing deny-by-default, and remove or lock debug, legacy and exposed-file endpoints.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/17-endpoint-inventory-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Generate the route list for every service (Laravel `route:list --json`, Next.js route scan, Express dump, API gateway or Traefik routers).
2. For each route record: method, path, auth, role, rate tier, owner or module, last use if logs allow.
3. Identify: unauthenticated routes that should not be, legacy versions, duplicates, test routes, admin tooling, documentation UIs, GraphQL playground and introspection, metrics, health endpoints with detailed output.
4. If a staging or production URL exists, run `bash .agents/audit/scan.sh debugroutes https://<domain>`.
5. Check the reverse proxy: published services, dashboards, ports, default routers.
6. Check webhook endpoints for signature, replay and idempotency handling.

## Step 2: Fix

1. Create `docs/endpoints.md` (generated, with a script) and a CI check that fails when the generated file differs from the committed one.
2. Apply authentication globally and mark public routes explicitly in a short list.
3. Delete dead and legacy routes and code (do not just comment them out).
4. Disable or restrict by environment and network: Telescope, Horizon, Ignition, profilers, Swagger or OpenAPI UI, GraphQL playground and introspection, actuator and metrics, queue dashboards.
5. Ensure sensitive files are not served: `.env`, `.git`, backups, dumps, logs, lockfiles in the web root.
6. Block unneeded HTTP methods; ensure GET and HEAD are side-effect free.
7. Reduce public health endpoints to a minimal status; move detail to an internal route.
8. Lock down the proxy dashboard and unused routers.

## Step 3: Verify

- `scan.sh debugroutes` shows no 200 on risky paths.
- Inventory check passes in CI; adding an unprotected route makes it fail.
- Proxy dashboard unreachable from the internet.

## Human actions required

- Confirm with the owner which legacy endpoints still have consumers before deletion; coordinate any mobile app version that calls old routes.

## Done when

The inventory is committed and enforced, and the risky-path probe is clean.

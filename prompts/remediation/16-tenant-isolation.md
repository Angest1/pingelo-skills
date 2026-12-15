# Remediation 16: Tenant isolation and row level security

Controls: SEC-06.1 to SEC-06.9 | Skill: `.agents/skills/tenant-isolation/SKILL.md`

Goal: one tenant or user can never read or write another's data, enforced by the database and the application, and proven by tests.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/16-tenant-isolation-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. List all tables and classify: tenant-owned, user-owned, global. Record which have `tenant_id` or `user_id`, NOT NULL, index and foreign key.
2. For PostgreSQL: query `pg_class` for `relrowsecurity` and `relforcerowsecurity`, `pg_policies` for policies, and role attributes (`rolsuper`, `rolbypassrls`) and table ownership for the application role.
3. Check how tenant context reaches the database (session setting, `SET LOCAL`, ORM scope) and the pooler mode.
4. Review raw queries, `withoutGlobalScopes`, admin queries, reports, exports, views, materialized views, functions marked `SECURITY DEFINER`.
5. Check caches, queues, search indexes, object-storage prefixes and realtime channels for tenant namespacing.
6. Admin: what can the admin role read? Compare with the product rule (for example aggregate only).
7. List existing cross-tenant tests.

## Step 2: Fix

1. Add missing `tenant_id` columns, constraints and indexes via reversible migrations (see the migration safety rules in `.agents/skills/regression-analysis/SKILL.md`).
2. Enable and force RLS on every tenant-owned table; add `USING` and `WITH CHECK` policies using a transaction-local setting.
3. Run the application as a non-owner, non-superuser role without `BYPASSRLS`; keep migrations on a separate role.
4. Set tenant context per transaction (`set_config(..., true)` or `SET LOCAL`) in middleware and in queue jobs; never at session level on pooled connections.
5. Keep application-level scoping as a second layer; fix every unscoped raw query.
6. Views: `security_invoker` where supported; fixed `search_path` on definer functions.
7. Namespace cache keys, queue payloads, storage prefixes and channels by tenant.
8. Admin: replace direct table access with aggregate views or functions; add audited break-glass access if the product allows it.
9. Add the cross-tenant test matrix to CI for every resource and verb, including a pooled-connection reuse test.

## Step 3: Verify

- With tenant A context, reads of tenant B rows return zero; inserts with tenant B id fail.
- Two sequential requests on one pooled connection do not share context.
- Admin role cannot select tenant application tables.
- Report includes the policy list and role attributes as evidence.

## Human actions required

- Production database role changes and pooler settings need an operator with credentials; provide the exact SQL and a rollback.

## Done when

RLS is forced everywhere it applies, tests prove isolation, and admin access matches the product rule.

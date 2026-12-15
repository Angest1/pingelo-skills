# Remediation 10: Sanitize inputs; reject oversized or malformed payloads

Controls: SEC-03.1 to SEC-03.12 | Skill: `.agents/skills/input-hardening/SKILL.md`

Goal: every endpoint validates against a schema, enforces size and shape limits, rejects malformed requests with correct status codes, and avoids injection, SSRF, traversal and mass assignment.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/10-input-payload-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Produce the route list and, for each handler, note: validation schema present, unknown fields handling, field length and array limits, body size cap (app and proxy), content-type enforcement.
2. Find dangerous sinks: `rg -n "dangerouslySetInnerHTML|\{!!|v-html|innerHTML|eval\(|unserialize\(|exec\(|shell_exec|child_process|raw\(|whereRaw|DB::raw|queryRaw"` and review each.
3. Find server-side fetches of user-influenced URLs (webhooks, image import, geocoding proxies) and redirect parameters (`next`, `returnTo`, `url`).
4. Find file handling that uses user-supplied names or paths; exports (CSV or Excel) with user data; log lines with user data.
5. Probe with a 5 MB body, a 10,000-element array, deeply nested JSON, wrong content type, malformed JSON, null bytes and unknown fields; record the status codes returned (500 is a finding).

## Step 2: Fix

1. Add schemas (FormRequest, Zod `.strict()`, Valibot or class-validator, per the stack) to every handler; use only validated data downstream; explicit `$fillable` or allowlists.
2. Add caps: body size at the proxy and in the app (default 1 MB JSON, larger only on named upload routes), string lengths, array lengths, numeric ranges, nesting depth, pagination maximum, domain limits (for example waypoints per route).
3. Map failures to 400, 413, 415, 422 consistently with one error shape and no internals.
4. Parameterize all queries; encode output by context; sanitize rich text with an allowlist sanitizer; remove raw HTML sinks that take user data.
5. SSRF protection for server-side fetches: host allowlist, block private, loopback, link-local and metadata ranges after DNS resolution, re-check redirects.
6. Validate redirect targets against an allowlist; neutralize spreadsheet formula prefixes in exports; strip newlines in logs.
7. Never build storage or filesystem paths from user input.
8. Add negative tests per high-risk endpoint (oversize, wrong type, deep nesting, null bytes, unknown fields).

## Step 3: Verify

- The probe set returns 400, 413, 415 or 422 as designed and never 500.
- Negative tests pass; dangerous-sink scan has each remaining use justified in a code comment.

## Human actions required

- Confirm product limits (waypoints, upload sizes, field lengths) with the owner when the code lacks a documented value.

## Done when

No endpoint accepts unbounded or unvalidated input, and malformed requests are rejected cleanly.

# Remediation 21: Caching and SSE safety

Controls: SEC-10.1 to SEC-10.11 | Skill: `.agents/skills/cache-realtime/SKILL.md`

Goal: caches never leak data across users or tenants and respect provider terms; streaming endpoints are authenticated, bounded and cleaned up.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/21-cache-sse-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. List every cache: HTTP caching headers, CDN rules, Redis or in-memory caches, memoized provider calls (geocoding, routing, matrices), computed dashboards. For each record the key shape, TTL, size limit, invalidation, and whether the value is personal or tenant-specific.
2. Probe authenticated endpoints through the CDN or proxy for `Cache-Control` and `Vary`.
3. Check provider terms on caching (for example maximum retention for geocoding results) and compare with the TTLs in use.
4. Check Redis: authentication, network exposure, `maxmemory` and eviction policy, key prefixes per app.
5. List SSE, WebSocket and streaming endpoints: how they authenticate (cookie or token, token in query string?), how channels are chosen, authorization re-checks, concurrency caps, heartbeats, idle timeout, reconnect behavior, cleanup on disconnect, proxy buffering and timeouts.
6. Load test: 100 connections for one user; abrupt client disconnects; watch memory and connection counts.

## Step 2: Fix

1. Central key builder `cacheKey(namespace, { tenantId, userId, locale, params })`; replace ad hoc keys; include every varying dimension.
2. Authenticated and personal responses: `Cache-Control: private, no-store`; correct `Vary`; shared caches only for public data.
3. Normalize cache inputs (strip tracking parameters, validate headers used in keys); do not cache errors for long.
4. Provider caches: global cache for non-personal data with TTL below the provider limit, dataset-version invalidation, size caps, single-flight locking against stampedes.
5. Redis hardening: auth, internal network only, memory cap and eviction, prefixes.
6. Purge personal data from caches on account deletion; encrypt or avoid personal values.
7. SSE: authenticate on connect with cookie or short-lived token in a header; derive channels server-side from identity; re-check authorization; close on token expiry; per-user, per-tenant and per-IP caps; heartbeat every 15 to 30 seconds; drop slow consumers; support `Last-Event-ID` with jittered reconnect.
8. Disconnect cleanup of listeners, timers and subscriptions; configure proxy for streaming (no buffering, adequate timeouts, HTTP/2).

## Step 3: Verify

- Test: user A's cached response is not served to user B on the same URL.
- Test: SSE rejects unauthenticated and cross-tenant subscriptions; the connection beyond the cap is refused.
- Memory and connection counts return to baseline after 1,000 connect and disconnect cycles.

## Human actions required

- Confirm provider caching limits against the provider's current terms.

## Done when

Cache keys and headers are tenant-safe, and streams are authenticated, capped and leak-free.

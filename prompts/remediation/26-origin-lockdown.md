# Remediation 26: Close the direct-IP path around the CDN or WAF (origin lockdown)

Controls: OPS-01.13 to OPS-01.18 | Skill: `.agents/skills/container-vps-hardening/SKILL.md` and its `origin-lockdown.md` guide

Goal: visitors and attackers cannot bypass the CDN or WAF by connecting to the origin server's IP. The lock is opt-in per project route, generated from the CDN's published ranges, refreshed on a schedule and verified from outside.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/26-origin-lockdown-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Confirm a CDN or WAF proxies the hostnames of this project (DNS records point to the CDN, not to the server). If none does, report "not applicable" and stop.
2. Find the shared reverse proxy configuration and this project's compose labels: entrypoints, certificate resolver, existing middlewares per router, file provider settings, forwarded-header trust, dashboard exposure.
3. Determine the origin IP and whether it can be found by others (old DNS records, mail servers on the same host, certificate transparency logs). Record it in the report only as a masked value.
4. If the person can run commands from a machine outside the CDN, run `bash .agents/audit/scan.sh origin https://<hostname> <origin-ip>`; a 2xx result means the edge is bypassable today.
5. Check the CDN encryption mode (must validate the origin certificate end to end) and whether every hostname to lock is proxied.
6. Check how the application derives the client IP and whether rate limits depend on a CDN client-address header (see `07-rate-limiting`).
7. Check certificate issuance method (HTTP challenge or DNS challenge) and monitoring probes that hit the origin directly.

## Step 2: Fix (repository changes for this project; exact commands for the shared proxy)

1. Shared proxy (once per host; do not apply yourself unless asked, hand the person the exact change and a rollback): enable the file provider with `watch: true`, install `scripts/cdn-allowlist.sh` from the skill folder, run it to produce the middleware file with the name `cf-only`, and schedule it daily (cron or systemd timer) with failure alerting.
2. This project: add the opt-in label to the web router only, with the allowlist first in the chain: `traefik.http.routers.${APP_SLUG}.middlewares=cf-only@file` (or `cf-only@file,<existing>`). Do not add it to other routers, to entrypoints or to non-proxied hostnames.
3. Tier 2 (recommended for real attack targets): add a secret request header at the CDN and require it in the router rule (`Header(...)` matcher) with the value in the env file; or plan authenticated origin pulls with your own client certificate. Document the rotation procedure.
4. Application: configure trusted proxies for the proxy network and read the client address from the header chosen for the deployment; add a test that a forged header from outside does not change the limiter bucket.
5. Add to the runbook: how to verify, how to refresh the ranges manually, and the break-glass procedure to disable the lock (remove the label, turn off DNS proxying) if the CDN is unavailable.
6. Update `docs/compliance-profile.md` (CDN or WAF in front: yes) and the project README deployment notes.

## Step 3: Verify (from outside the CDN)

- Direct origin probe with the real Host header returns 403 (or 404 with the secret header tier); bare IP and wrong Host also fail.
- The public hostname through the CDN returns 200 and the application sees the correct scheme and client address.
- The generator job runs, reports unchanged or updated, and a simulated failure keeps the last good file.
- Certificate renewal still works (check the proxy logs at the next renewal or force a renewal in staging).
- Paste before and after probe output into the report.

## Human actions required

- Apply the shared proxy change on the server and schedule the refresh job.
- Configure the CDN side: encryption mode that validates the origin, request-header rule for the secret, client certificate if using mutual TLS, DNS proxying on every locked hostname.
- Consider rotating the origin IP if it has been exposed historically; remove records that reveal it.

## Done when

The direct-origin probe is refused, the public path works, the refresh job is scheduled, and the break-glass procedure is documented.

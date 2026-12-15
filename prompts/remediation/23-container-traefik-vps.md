# Remediation 23: Containers, Traefik and the shared VPS

Controls: OPS-01.1 to OPS-01.12 | Skill: `.agents/skills/container-vps-hardening/SKILL.md`

Goal: containers run least-privilege, networks are isolated per project, nothing sensitive is published, Traefik is locked down, the host is hardened and volumes persist.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/23-container-traefik-vps-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Run `bash .agents/audit/scan.sh compose` for a first sweep. Read every Dockerfile, compose file, Traefik static and dynamic configuration, and deployment script. If you have shell access to the host (read-only commands only): `docker ps --format`, `docker inspect`, `ss -tlnp`, firewall status, SSH config, update status.
2. Check each container: user, capabilities, read-only filesystem, limits, image tags and digests, base image, secrets in `ENV` or `ARG`, `.dockerignore`.
3. Check networks: one shared flat network or per-project networks; database, cache and object-store ports published to the host.
4. Check Traefik: dashboard exposure, `api.insecure`, `exposedByDefault`, Docker socket mounting, TLS settings, middlewares per router, ACME storage permissions.
5. Check host: SSH password login, root login, firewall rules, fail2ban or CrowdSec, automatic security updates, log rotation, disk alerts.
6. Check volumes: named volumes mounted at the real data directory of each image; test by recreating containers.
7. Check dev versus production compose differences (bind mounts, debug ports, `latest` tags).

## Step 2: Fix (change files in the repository; give exact host commands for the human to run)

1. Dockerfiles: non-root user, multi-stage build, minimal base, pinned tags, no secrets, `.dockerignore`.
2. Compose: `cap_drop: [ALL]`, `no-new-privileges`, `read_only` with tmpfs where possible, resource limits, health checks, restart policies; remove published database and cache ports; use per-project internal networks and a dedicated proxy-facing network.
3. Traefik: disable the insecure API, protect or disable the dashboard (auth plus IP allowlist), `exposedByDefault=false`, socket proxy instead of mounting the Docker socket, TLS 1.2 or newer, standard middleware chain (security headers, rate limit, in-flight limit, request-size buffering), ACME file permissions 600.
4. Secrets: out-of-repo env file with restrictive permissions or Docker secrets; remove from committed compose files.
5. Volumes: correct mount paths and a documented recreate test.
6. Host hardening checklist (for the human): SSH keys only, no root login, firewall allowing 22, 80, 443, fail2ban or CrowdSec, unattended security upgrades, Docker log rotation, disk and memory alerts.
7. Add image scanning to CI (see `25-supply-chain`).

## Step 3: Verify

- From outside the network: only ports 80 and 443 respond; the dashboard returns 401 or 403.
- `docker inspect` shows non-root, dropped capabilities and limits.
- `docker compose down && docker compose up -d`: data of every stateful service persists.

## Human actions required

- If a CDN or WAF fronts the sites, continue with `26-origin-lockdown` (direct-IP bypass).
- Run host-level commands and review them before running; take a backup first; schedule changes with a rollback plan.

## Done when

The external scan shows only the proxy ports, containers are least-privilege and data survives container recreation.

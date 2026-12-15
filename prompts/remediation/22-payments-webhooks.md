# Remediation 22: Payments, webhooks and entitlements (MercadoPago)

Controls: SEC-11.1 to SEC-11.11 | Skill: `.agents/skills/payments-security/SKILL.md`

Goal: card data never touches the system, prices are server-authoritative, webhooks are verified and idempotent, entitlements follow the provider state and are reconciled.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/22-payments-webhooks-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Locate checkout creation, subscription creation, webhook routes, entitlement checks, refund and cancel code, and provider credentials usage.
2. Check card data handling: hosted checkout or provider fields; CSP frame allowances; no PAN or CVV in logs or database.
3. Check pricing: where plan prices and currency come from; whether the client can influence amount, plan or `external_reference`.
4. Webhooks: signature verification (HMAC of the documented template using the provider secret, request id and timestamp), replay window, re-fetch of the resource from the provider API, idempotency table, async processing, response speed, rate limits.
5. Entitlement states and transitions (trial, active, past due, paused, cancelled, refunded) and what each allows; grace periods; UI versus server enforcement.
6. Reconciliation job: exists? alerting?
7. Credentials: sandbox versus production separation; boot-time assertions.
8. Fraud and abuse: card testing protections, rate limits on checkout, trial abuse.
9. Records: audit log entries for payment events; tax documents.

## Step 2: Fix

1. Move to hosted checkout or provider fields if card data is handled directly; remove card data from logs.
2. Make prices and plan ids server-side; ignore client amounts; map `external_reference` server-side.
3. Implement or repair webhook verification, replay window, API re-fetch and the `payment_events` idempotency table with async processing.
4. Implement the entitlement state machine on the server with tests for each transition.
5. Add a daily reconciliation job comparing provider and local state with alerts.
6. Add boot assertions: production never runs with test credentials; separate secrets per environment.
7. Rate limit and protect checkout creation; add card-testing protections.
8. Write payment events to the audit log without sensitive data.
9. Ensure cancel and refund flows call the provider and confirm final state.

## Step 3: Verify

- Tests: bad signature returns 401; stale timestamp is rejected; duplicate event is a no-op; tampered client amount has no effect; each state transition grants or revokes access as designed.
- Reconciliation test with seeded drift raises an alert.

## Human actions required

- Configure the webhook URL and secret in the provider dashboard; rotate credentials if they were ever exposed; confirm tax document process with the accountant.

## Done when

Payment state changes only via verified provider data and the system self-heals through reconciliation.

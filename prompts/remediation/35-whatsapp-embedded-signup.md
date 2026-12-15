# Remediation 35: WhatsApp Embedded Signup (customer onboarding as a Tech Provider)

Controls: MET-02.1 to MET-02.13 | Skill: `.agents/skills/whatsapp-embedded-signup/SKILL.md` (read it first if present; otherwise follow this prompt) | Related: `34-meta-platform`, `16-tenant-isolation`

Goal: customers connect their WhatsApp Business Accounts through a flow that keeps secrets on the server, binds every result to the right tenant, is idempotent and reversible, and tells the customer what access they grant.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/35-whatsapp-embedded-signup-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze (read-only)

1. Decide applicability: does the product connect customers' WhatsApp numbers or WABAs? If it only uses its own number, report "not applicable" and stop.
2. Prerequisites: Tech Provider status, App Review and Advanced Access, the Facebook Login for Business configuration (`config_id` per environment), allowlisted domains and redirect URIs. Record what exists and what the human must confirm.
3. Browser code: SDK initialization and version, `FB.login` options, the `WA_EMBEDDED_SIGNUP` message listener (origin check, defensive parsing), where the `code` goes.
4. Server code: where the code is exchanged, whether the app secret is ever sent to the client, how state or nonce binds the session to the tenant, how ids are verified before saving, what is stored and how (token encryption, PIN encryption).
5. Post-signup steps: subscription of the app to the WABA, number registration, retries, state machine, idempotency, handling of abandoned or partial flows.
6. Multi-tenancy: storage of tokens, WABA and phone ids per tenant with isolation; webhook routing from verified mappings; behavior for unknown ids.
7. Lifecycle: token duration and monitoring, revocation and deauthorization handling, offboarding; customer disclosure, DPA and billing model; coexistence and migration support.

## Step 2: Report

Write `.agents/remediation-reports/35-whatsapp-embedded-signup-<YYYY-MM-DD>.md` with a table per control and the planned changes.

## Step 3: Fix

1. Browser: initialize the SDK once with the pinned version, enable the button after init, launch `FB.login` with the configuration id and `response_type: 'code'`, send the code and the server-issued `state` to the server immediately; accept the `WA_EMBEDDED_SIGNUP` event only from Meta origins and treat its ids as hints.
2. Server: validate and consume `state` (single use, short lived, tied to the authenticated tenant); exchange the code with the app id and secret; store the token encrypted; confirm the WABA and phone number belong to the authorized assets; save them under the tenant.
3. Implement the idempotent state machine (authorized, subscribed, registered, active): subscribe the app to the WABA, register the number with a generated PIN when required, retry stuck steps, alert after repeated failures, never create duplicate assets.
4. Isolation: per-tenant storage with row-level isolation; webhook routing by verified mapping; unknown ids dropped and logged.
5. Lifecycle: token validity monitoring, revocation handling that stops sends and deletes tokens, an offboarding procedure and a customer-facing disconnect action.
6. UX and disclosure: a pre-launch screen that lists the access requested, the provider's role as processor, terms and DPA acceptance, the billing model and how to disconnect; resume for abandoned flows; readable messages for Meta error codes.
7. Tests: two tenants onboarding in parallel, replay of a used code or state, forged browser event, half-finished flow resuming, revocation.
8. Record the implementation in a project skill (`extends: whatsapp-embedded-signup`) with control coverage.

## Step 3b: Verify

- The tests above pass; no secret or token appears in client code, logs or error reports (`scan.sh meta`, `scan.sh secrets`).
- Revoking access in Meta stops sends and clears tokens in staging.

## Human actions required

- Complete Tech Provider enrollment, App Review and Business Verification; create and test the Embedded Signup configuration in Facebook Login for Business; allowlist domains.
- Decide and publish the billing model (customer-owned payment method versus provider credit line).
- Test the flow with a Meta test business before real customers; record the Embedded Signup version in use and review the Meta changelog quarterly.

## Done when

Two tenants can onboard concurrently without crossing data, the flow is idempotent and reversible, secrets stay server-side, and customers see what they grant and how to disconnect.

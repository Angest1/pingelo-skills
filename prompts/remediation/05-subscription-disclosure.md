# Remediation 05: Renewal terms, consent and cancellation

Controls: LEG-05.1 to LEG-05.11 | Skills: `.agents/skills/billing-disclosure/SKILL.md`, `.agents/skills/payments-security/SKILL.md`

Goal: renewal terms are visible at the pay button, consent is recorded, cancellation is as easy as sign-up, and reminders and receipts are sent.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/05-subscription-disclosure-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Find the checkout UI and the server code that creates subscriptions (MercadoPago preapproval or equivalent). Screenshot or describe the pay screen at 320 px and at desktop width.
2. Check the pay screen for: all-in price with taxes and currency, billing period, "renews automatically until cancelled", renewal price and date, trial conversion terms, how to cancel, link to refund policy. Each must be visible without scrolling into legal text.
3. Check consent: checkbox or explicit button label; stored consent row with wording version.
4. Check cancellation: available in the same medium, number of steps compared to sign-up, immediate effect with access until the period ends, provider API called, confirmation email.
5. Check emails: purchase confirmation, per-charge receipt, pre-renewal reminder for non-monthly plans, trial-ending reminder.
6. Check price-change handling, refund policy page, tax documents (Chile: boleta or factura electrónica).
7. Look for dark patterns: hidden cancel, confirmshaming, fake urgency, pre-ticked boxes.

## Step 2: Fix

1. Add a `PriceDisclosure` component directly above the pay button, fed by the same server plan config that creates the charge.
2. Make the button label state the commitment, for example "Subscribe: 10 USD per month, renews monthly".
3. Add the `consents` record written in the same transaction as the subscription.
4. Implement or fix self-service cancellation: `cancel_at_period_end`, provider API call, confirmation email, state shown accurately in the account page.
5. Add the confirmation email and the reminder job (days before annual renewal; before trial conversion).
6. Add a refund and cancellation policy page linked at checkout.
7. Add webhook-driven state mapping for authorized, paused, cancelled and failed (see `22-payments-webhooks`).
8. Remove dark patterns found.

## Step 3: Verify

- End-to-end tests: disclosure text present; consent row written; confirmation email queued; cancel flow reaches the provider and sends confirmation.
- Usability check: someone unfamiliar finds the renewal terms and the cancel path in under 30 seconds.

## Human actions required

- Counsel reviews wording for each target market (Chile consumer law, and US state rules if US customers exist).
- Accountant confirms tax document flow.

## Done when

A buyer cannot miss that the plan renews, and a subscriber can cancel without contacting anyone.

# Remediation 13: Legal pages, clickwrap acceptance and error pages

Controls: LEG-08.1 to LEG-08.10 | Skill: `.agents/skills/legal-pages-consent/SKILL.md`

Goal: required legal pages exist, are versioned and linked everywhere, acceptance is captured with proof, dark patterns are removed and error pages are branded and safe.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never print real secrets or personal data. In reports show at most the first 4 characters plus the provider name.
- No destructive commands (no `git reset --hard`, force-push, database drops, `rm -rf` outside build output). Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Discover the real stack from manifests first (Laravel, Next.js, Node, Android, Docker, Traefik...). Use the project's own test runner and linters.
- Write the report to `.agents/remediation-reports/13-legal-pages-clickwrap-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.
- Anything only a human can do (provider dashboards, registrations, counsel review, key rotation at the vendor) goes under "Human actions required", never silently skipped.
- If `docs/compliance-profile.md` exists, respect it; otherwise infer the profile from code, state your assumptions at the top of the report, and treat unknowns as applicable.

## Step 1: Analyze

1. Fetch or locate pages: Terms, Privacy, Cookies, Refund and Cancellation, Acceptable Use, DMCA (if UGC), Contact with legal entity identity, Accessibility statement, `/.well-known/security.txt`.
2. Check the footer on every layout: all legal links present on public and authenticated pages.
3. Sign-up and checkout: is acceptance an unchecked checkbox with links? Is acceptance stored (document, version hash, timestamp, hashed IP, user agent)? Is re-acceptance forced when a version changes?
4. Check documents for effective date and changelog.
5. Error pages: trigger 404, 403, 419, 429, 500, 503; check status codes (no soft 404), branded design, absence of stack traces, paths or SQL, `noindex`.
6. Scan the funnel for dark patterns: pre-ticked consents, asymmetric buttons, confirmshaming, fake urgency, hidden fees.
7. Chile-facing products: Spanish text, CLP prices with IVA, contact details required for consumer information.

## Step 2: Fix

1. Create missing pages as drafts for counsel review, clearly marked as drafts in the report (not in the public page text). Do not invent legal claims; keep placeholders for entity details.
2. Add the `legal_documents` and `legal_acceptances` tables and the re-acceptance gate; make the footer a single shared component.
3. Convert any browsewrap acceptance to clickwrap at sign-up and checkout.
4. Add custom error views (Laravel `resources/views/errors/*.blade.php`; Next `not-found.tsx`, `error.tsx`, `global-error.tsx`) with correct status codes, helpful links and no internals.
5. Add `/.well-known/security.txt` with contact, policy URL and expiry (RFC 9116).
6. Remove dark patterns identified.
7. Run the accessibility checks from `.agents/skills/accessibility-review/SKILL.md` on the new pages.

## Step 3: Verify

- Tests: sign-up without the checkbox fails; with it an acceptance row exists; bumping a version triggers the gate.
- `curl -I` for each error scenario shows the right status and `noindex`; forced server error shows no internals.
- All legal URLs return 200 and appear in the footer.

## Human actions required

- Counsel reviews and approves all legal text, governing law, liability limits and consumer-law compatibility.

## Done when

Every required page is live, linked and versioned, acceptance is provable and error pages are safe.

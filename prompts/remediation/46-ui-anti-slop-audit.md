# Remediation 46: UI Anti-Slop & Pre-Delivery Audit

Controls: DSN-03.1 to DSN-03.25 | Skill: `.agents/skills/ui-anti-slop-audit/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: eliminate all 20 AI Design Slop clichés unless explicitly justified in `DESIGN.md`, and run the mandatory pre-delivery self-audit across all UI/UX controls.

## Operating rules

- Existing project: smallest possible diffs, no rewrites, no new dependency unless unavoidable.
- Order: analyze (read-only) -> write the report -> fix -> verify.
- Write the report to `.agents/remediation-reports/46-ui-anti-slop-audit-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. Never commit that folder.

## Step 1: Analyze (read-only)

1. Audit copy, typography, surfaces, borders, gradients, badges, and diagrams against `DSN-03.1` to `DSN-03.20`.
2. Cross-check any flagged pattern against `DESIGN.md` to separate intentional brand choices from unrequested AI template slop.
3. Run `.agents/skills/ui-anti-slop-audit/references/pre-delivery-checklist.md` across all main views.
4. Review the rendered page section by section for the finish pass (`DSN-03.22`), stand-in photos (`DSN-03.23`) and hard cuts between sections (`DSN-03.24`).

## Step 2: Fix

Remove unrequested slop patterns, consolidate accent tokens, replace border/divider clutter with whitespace and surface contrast, tighten copy, and clean headings.

## Step 3: Verify

- Re-run `references/pre-delivery-checklist.md` and confirm zero unapproved slop signals remain.

## Done when

Every `DSN-03.1` to `DSN-03.25` control is verified with rendered or code evidence.

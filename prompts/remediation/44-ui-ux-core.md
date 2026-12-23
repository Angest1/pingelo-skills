# Remediation 44: UI/UX Core Technical Foundations

Controls: DSN-01.1 to DSN-01.19 | Skill: `.agents/skills/ui-ux-core/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: ensure every form, interactive target, theme loader, image, anchor heading, validation flow, toast, and metadata block satisfies the mandatory UI/UX core controls.

## Operating rules

- Existing project: smallest possible diffs, no rewrites, no new dependency unless unavoidable.
- Order: analyze (read-only) -> write the report -> fix -> verify.
- Write the report to `.agents/remediation-reports/44-ui-ux-core-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. Never commit that folder.

## Step 1: Analyze (read-only)

1. Audit all forms for submit-button disable/loading state (`DSN-01.1`), `Enter` submission and logical `Tab` order (`DSN-01.5`), `onBlur`/`onSubmit` validation (`DSN-01.7`), and inline `aria-invalid`/`aria-describedby` errors plus empty/loading states (`DSN-01.8`).
2. Audit interactive elements for `>= 44x44px` hit areas (`DSN-01.2`), images/media for explicit `aspect-ratio` or `width`/`height` (`DSN-01.4`), and anchored headings/sections for `scroll-margin-top` (`DSN-01.6`).
3. Audit theme initialization for a blocking `<head>` script (`DSN-01.3`), timed toasts for `hover` + `focus-within` pause (`DSN-01.9`), and public pages for Open Graph `1200x630` + `twitter:card` metadata (`DSN-01.10`).
4. Run the scroll-overlap audit on every page (`DSN-01.11`) and check the header at scroll 0 (`DSN-01.12`), URL fields with a bare domain (`DSN-01.13`), dropdowns (`DSN-01.14`), focus after click, Enter and Tab (`DSN-01.15`), scrollbar and layout shift with a dialog open (`DSN-01.16`), sidebar height (`DSN-01.17`), pinned scenes (`DSN-01.18`) and live counters (`DSN-01.19`).

## Step 2: Fix

Apply minimal targeted fixes for every failing control without altering unrelated layout or business logic.

## Step 3: Verify

- Keyboard-test form submission, blur validation, and toast pause.
- Verify rendered hit areas (`>= 44x44px`), `CLS = 0` on media, zero theme flash on reload, and complete OG tags.

## Done when

Every `DSN-01.1` to `DSN-01.19` control passes with rendered or code evidence.

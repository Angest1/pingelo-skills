# Remediation 47: Mobile Navigation Menu

Controls: DSN-04.1 to DSN-04.17 | Skill: `.agents/skills/mobile-nav-menu/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: replace any ad-hoc hamburger menu with the standard one: morphing three-line icon, card panel with staggered links and backdrop, focus trap and return, position-preserving scroll lock, Escape and backdrop close, desktop auto-close, `inert` when closed, 44 px targets, reduced motion, and a no-JavaScript fallback.

## Operating rules

- Existing project: smallest possible diffs, no rewrites of unrelated header code, no new dependency.
- Order: analyze (read-only) -> write the report -> fix -> verify.
- Write the report to `.agents/remediation-reports/47-mobile-nav-menu-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. Never commit that folder.

## Step 1: Analyze (read-only)

1. Locate the toggle, panel and script; record which of DSN-04.1 to DSN-04.17 fail, with file and line.
2. Run the keyboard, scroll-position, resize, anchor, reduced-motion and JavaScript-disabled checks from the skill's Detection section at 390 px.

## Step 2: Fix

Adopt the skill's markup, styles and behaviour module, mapping colors, radii and shadows to the project's design tokens. Keep the existing links, labels and routes.

## Step 3: Verify

- Keyboard-only and screen-reader (or accessibility tree) evidence for open, cycle, Escape and closed states.
- Scroll position identical before open and after close; menu closes when resized past the breakpoint.
- Screenshots closed/open at 390 px in every theme; reduced-motion and no-JS renders.

## Done when

Every `DSN-04.1` to `DSN-04.17` control is verified with code or rendered evidence.

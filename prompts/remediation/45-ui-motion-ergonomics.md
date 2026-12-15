# Remediation 45: UI Motion, Interaction & Ergonomics

Controls: DSN-02.1 to DSN-02.20 | Skill: `.agents/skills/ui-motion-ergonomics/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: enforce responsive, physically grounded, compositor-only motion with `prefers-reduced-motion` support, proper popover/dropdown timing, and Fitts/Hick/Doherty ergonomics.

## Operating rules

- Existing project: smallest possible diffs, no rewrites, no new dependency unless unavoidable.
- Order: analyze (read-only) -> write the report -> fix -> verify.
- Write the report to `.agents/remediation-reports/45-ui-motion-ergonomics-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. Never commit that folder.

## Step 1: Analyze (read-only)

1. Scan stylesheets and animation components for layout-property animations (`width`, `height`, `top`, `left`, `margin`) and missing `prefers-reduced-motion: reduce` handling (`DSN-02.20`).
2. Inspect dropdowns (`~250ms ease-out`, `DSN-02.2`), exits (`0.6x-0.7x` entrance, `DSN-02.3`), popovers (`scale(0.95)` origin-anchored, `DSN-02.4`), everyday controls for unwanted bounce (`DSN-02.10`), and list staggers (`30-40ms`, max `~8` items, `DSN-02.1`).
3. Audit key actions for `< 400ms` feedback (`DSN-02.19`), Fitts's Law placement/sizing (`DSN-02.17`), and Hick's Law progressive disclosure (`DSN-02.18`).

## Step 2: Fix

Replace layout-thrashing animations with `transform`/`opacity`, add `prefers-reduced-motion: reduce` paths, normalize durations/curves, and add immediate pending feedback on slow actions.

## Step 3: Verify

- Verify reduced-motion emulation collapses spatial movement.
- Verify no `scale(0)` popovers, no bouncy tabs/menus, and `< 400ms` interaction feedback.

## Done when

Every `DSN-02.1` to `DSN-02.20` control is verified with code or rendered evidence.

# Remediation 50: Rust web stack traps

Controls: OPS-05.1 to OPS-05.16 | Skill: `.agents/skills/rust-web-stack/SKILL.md` (read it first if present; otherwise follow this prompt)

Goal: a Rust web service (Axum, sqlx on SQLite, Askama, Alpine.js and htmx, headless Chromium) has no feature-unification hangs, no cascading data loss in migrations, no stale offline query metadata, no floating-point money, no inline code against a strict CSP, and a hardened browser runtime.

## Operating rules

- This is an EXISTING project: smallest possible diffs, no rewrites, no new dependency unless unavoidable (justify each in the report).
- Order: analyze (read-only) -> write the report -> fix -> verify. Do not start fixing before the report exists.
- Never run a migration against a database with real data while testing. Use a copy made with the online backup API or seeded fixtures.
- No destructive commands. Leave changes uncommitted unless the project's AGENTS.md says otherwise.
- Write the report to `.agents/remediation-reports/50-rust-web-stack-<YYYY-MM-DD>.md` using `.agents/templates/remediation-report.md`. That folder is gitignored: never commit it.

## Step 1: Analyze (read-only)

1. `cargo tree -e features -i serde_json` and `-i rust_decimal`: list who enables `arbitrary_precision`. Note whether `chromiumoxide` or another CDP client is in the workspace.
2. List the migrations that `DROP TABLE` a table that has child tables with `ON DELETE CASCADE`, and check whether they run inside a transaction.
3. Check the SQLite connection options (WAL, `busy_timeout`, `foreign_keys`) and how backups are taken.
4. Run `cargo sqlx prepare --workspace --check` and check that CI and the Dockerfile set `SQLX_OFFLINE=true`.
5. Search for `f64` on money paths, inline code in templates, `|safe` uses, CDN script tags, and Alpine expressions that need `eval`.
6. Check timeouts around browser, HTTP and database calls, and how concurrency of long jobs is bounded.
7. Read the container files: user, `--no-sandbox` placement, capabilities, read-only root, limits, multi-stage build, `--locked`.

## Step 2: Fix

Apply the skill's Fix Recipes for every failing control, one control per change where possible. Add the tests the skill's Verification list names: a cascade test on seeded data, an inline-code test over the public routes, and a clean-container offline build.

## Step 3: Verify

Run `cargo fmt --all --check`, `cargo clippy --workspace --all-targets -- -D warnings` and `cargo test --workspace`, plus one real end-to-end browser run. Paste the real output into the report.

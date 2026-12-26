# Distributing the Library to Many Projects

The library is the source of truth; projects hold installed copies plus a lock file. This keeps agents working offline, makes each project self-contained, and still lets you detect drift and roll out updates.

## Options compared

| Approach | Pros | Cons | Use when |
|---|---|---|---|
| Hub-and-Spoke (`install.mjs` + `sync.mjs`, **recommended**) | Cross-platform Node `>= 20`; wires Claude/Gemini/Cursor/Git hooks; 3-way `pull` preserves local edits; `promote` with anti-leak guard; passive drift check on session start | Requires Node.js `>= 20` | Default for all projects |
| Copy plus lock (`scripts/install.sh`) | Dependency-free bash; project is self-contained; drift detectable | Updates are manual; no multi-agent hook wiring | Bash-only environments or CI without Node |
| Git submodule | Exact version pinned by git | Submodule friction; agents see a nested repo; Windows quirks | One monorepo with strict pinning |
| Git subtree | No special tooling for contributors | Noisy history; merges are manual | You want the library history inside each repo |
| Symlinks | Instant updates while developing the library | Breaks in CI and on Windows without developer mode; not portable | Only on your own machine while editing skills |
| Package registry (npm or composer) | Familiar versioning | Skills are Markdown, not code; extra publishing overhead | Not recommended now |
| Third-party `skills add` | Good for external skills | Does not model packs, prompts or scanners | Keep for vendor skills pinned in `skills-lock.json` |

## Recommended flow (Hub-and-Spoke with Node.js `>= 20`)

1. **In the hub**: edit skills or hooks, run the test suites (`node .agents/test-hooks.mjs`, `test-memory.mjs`, `test-sync.mjs`, `test-reframe-game.mjs`, `test-reframe-app.mjs`, `test-video-prod.mjs`, `test-video-qa.mjs`, `bash scripts/validate.sh`), bump `VERSION`, update `CHANGELOG.md`, and tag the release.
2. **Install into a project**:
   ```bash
   node ~/src/pingelo-skills/.agents/install.mjs ../project --agents=all
   node ~/src/pingelo-skills/.agents/install.mjs ../project --check
   ```
   This installs `.agents/skills/`, `.agents/hooks/`, `.agents/sync/`, `.agents/sync.mjs`, and `.agents/remediation/` (gitignored), keeps what it creates out of git through `.git/info/exclude` (`--versioned` commits it), writes `.agents/skills-lock.json` (LF-normalized SHA-256) and `.agents/pingelo.lock`, registers the project in `~/.agents-skills-registry.json`, and wires Claude Code, Gemini CLI / Antigravity, Cursor, `AGENTS.md`, and Git `pre-commit`. Never overwrites `.agents/memory/`, `.agents/local/`, or `DESIGN.md`.
3. **Migrate an existing project** that lacks `.agents/skills-lock.json`:
   ```bash
   node ~/src/pingelo-skills/.agents/sync.mjs migrate ../legacy-project --agents=all
   ```
4. **Monitor and update across the fleet**:
   ```bash
   node ~/src/pingelo-skills/.agents/sync.mjs status --all
   node .agents/sync.mjs pull                          # 3-way merge; writes .hub-incoming on conflict
   node ~/src/pingelo-skills/.agents/sync.mjs pull --all
   ```
   `session-start.mjs` also checks Hub HEAD passively (`< 25ms`, zero subprocesses) and warns when a spoke is behind.
5. **Promote generic improvements back to the hub**:
   ```bash
   node .agents/sync.mjs promote --include-local --push --pr
   ```
   Runs `leak-guard.mjs` before creating a clean branch in the hub.
6. **Cross-machine portability**: override paths with `AGENTS_HUB_PATH` and `AGENTS_REGISTRY_PATH`. Manage registrations with `register <path>`, `unregister <path>`, and `prune`.

### Bash alternative (`scripts/install.sh`)

1. In a project: `scripts/install.sh --target ../project --agents-md --remediation --mirror claude` (default packs: `core,legal,security,ops,quality`).
   - Packs: `core` universal procedure skills; `legal`, `security`, `ops`, `quality` guardrails (default); `growth`, `integrations`, `mobile`, `desktop`, `design`, and `games` only when the project has them; `--skills` and `--exclude` for an exact selection; `all` for everything. Full table: `docs/getting-started.md`.
   - `--agents-md` creates `AGENTS.md` with routing rows only for installed skills (or writes `.agents/AGENTS.routing.md` when one exists).
   - `--remediation` installs the one-shot prompts into `.agents/remediation/` and adds that folder and `.agents/remediation-reports/` to `.gitignore`.
   - `--mirror claude` copies base and project skills to `.claude/skills/` for Claude Code.
2. Check drift: `scripts/install.sh --target ../project --check` reports `OUTDATED` and `MODIFIED`.

## CI drift check (optional)

Commit `.agents/pingelo.lock` in each project. A CI job can recompute the hash of every installed skill directory with the same recipe the installer uses (`find DIR -type f | sort | xargs cat | sha256sum`) and compare it with the lock, failing on unexpected local edits. Keep the library checkout path in a CI variable and run `install.sh --target . --check` there if the library is available to the job.

## Windows

`install.sh` and `scan.sh` are bash. Run them in Git Bash or WSL. Copy mode (the default) avoids symlink problems. Paths in prompts use forward slashes.

## Project-specific skills

Projects add their own skills next to the installed ones (for example `.agents/skills/route-optimization/`). Follow the reduced section set in `docs/skill-authoring.md`. Do not edit installed library skills in place; the next install will overwrite them.

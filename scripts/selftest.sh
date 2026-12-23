#!/usr/bin/env bash
# Regression tests for the library's own tools: install.sh, scan.sh, red-green.sh, mutate-switch.py, skill-sync.sh, harvest.sh, cdn-allowlist.sh.
# Dependency-free (bash, git, grep, awk). Builds throwaway fixtures under a temp directory and removes them at the end.
# Usage: bash scripts/selftest.sh
set -u
LIB="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d "${TMPDIR:-/tmp}/selftest.XXXXXX")"
trap 'rm -rf "$T"' EXIT
PASS=0; FAILN=0
ok()   { PASS=$((PASS + 1)); printf '  ok    %s\n' "$1"; }
bad()  { FAILN=$((FAILN + 1)); printf '  FAIL  %s\n' "$1"; }
check() { # check "name" condition-command...
  local name="$1"; shift
  if "$@" >/dev/null 2>&1; then ok "$name"; else bad "$name"; fi
}
has()  { grep -qE "$2" <<< "$1"; }           # has "$text" regex
SCAN="$LIB/scripts/audit/scan.sh"; RG="$LIB/scripts/audit/red-green.sh"; SS="$LIB/scripts/audit/skill-sync.sh"
git config --global --get user.email >/dev/null 2>&1 || { export GIT_AUTHOR_NAME=t GIT_AUTHOR_EMAIL=t@t GIT_COMMITTER_NAME=t GIT_COMMITTER_EMAIL=t@t; }

echo "== install.sh"
P="$T/proj"; mkdir -p "$P"
out=$(timeout 120 bash "$LIB/scripts/install.sh" --target "$P" --packs core,quality --agents-md 2>&1)
check "installs skills and lock"            test -f "$P/.agents/pingelo.lock" -a -d "$P/.agents/skills/test-integrity"
check "installs every template"             test -f "$P/.agents/templates/requirements.md" -a -f "$P/.agents/templates/project-skill.md"
check "installs the audit tools"            test -x "$P/.agents/audit/scan.sh" -a -x "$P/.agents/audit/red-green.sh" -a -x "$P/.agents/audit/skill-sync.sh"
check "keeps scripts LF via .gitattributes" grep -q 'eol=lf' "$P/.gitattributes"
check "creates AGENTS.md"                   test -f "$P/AGENTS.md"
dangling=0; for r in $(grep -oE '\.agents/skills/[A-Za-z0-9_-]+/SKILL\.md' "$P/AGENTS.md" | sort -u); do [ -f "$P/$r" ] || dangling=$((dangling + 1)); done
check "AGENTS.md has no dangling rows"      test "$dangling" -eq 0
check "AGENTS.md omits uninstalled routers" bash -c "! grep -q 'meta-platform' '$P/AGENTS.md'"
P2="$T/proj2"; mkdir -p "$P2"; echo "# mine" > "$P2/AGENTS.md"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P2" --packs core --agents-md >/dev/null 2>&1
check "existing AGENTS.md untouched"        test "$(cat "$P2/AGENTS.md")" = "# mine"
check "routing rows written to merge file"  test -s "$P2/.agents/AGENTS.routing.md"
echo "x" >> "$P/.agents/skills/test-evidence/SKILL.md"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P" --packs core,quality >/tmp/st.$$ 2>&1
check "skips locally modified base skill"   grep -q 'SKIPPED (modified locally' /tmp/st.$$
check "--check reports MODIFIED"            bash -c "timeout 60 bash '$LIB/scripts/install.sh' --target '$P' --check | grep -q MODIFIED"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P" --packs core,quality --force >/dev/null 2>&1
check "--force restores the skill"          bash -c "! grep -q '^x\$' '$P/.agents/skills/test-evidence/SKILL.md'"
P3="$T/proj3"; mkdir -p "$P3/.agents/skills/android-hardening"; echo "mine" > "$P3/.agents/skills/android-hardening/SKILL.md"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P3" --packs mobile >/tmp/st.$$ 2>&1
check "skips same-named project skill"      grep -q 'SKIPPED (a skill with this name' /tmp/st.$$
rm -f /tmp/st.$$

echo "== install.sh: exact selection, third-party packs, mirror"
P4="$T/proj4"; mkdir -p "$P4"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P4" --skills grill-me,animate,impeccable --exclude impeccable >/dev/null 2>&1
check "--skills installs only those"        test "$(ls "$P4/.agents/skills" | tr '\n' ' ')" = "animate grill-me "
check "unknown --skills name fails"         bash -c "! timeout 60 bash '$LIB/scripts/install.sh' --target '$P4' --skills no-such-skill"
mkdir -p "$P4/.agents/skills/mine"; printf -- '---\nname: mine\ndescription: x\nmetadata:\n  kind: project\n---\n' > "$P4/.agents/skills/mine/SKILL.md"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P4" --mirror claude >/dev/null 2>&1
check "rerun reuses the recorded selection" test "$(ls "$P4/.agents/skills" | tr '\n' ' ')" = "animate grill-me mine "
check "mirror includes project skills"      test -f "$P4/.claude/skills/mine/SKILL.md" -a -f "$P4/.claude/skills/animate/SKILL.md"
timeout 120 bash "$LIB/scripts/install.sh" --target "$P4" --skills grill-me >/dev/null 2>&1
check "deselected skill stays tracked"      grep -q '^skill:animate=' "$P4/.agents/pingelo.lock"
o=$(timeout 120 bash "$LIB/scripts/install.sh" --target "$P4" --packs design --dry-run 2>&1)
# Expected: own skills declaring pack design plus third-party skills pinned to the design pack.
own_design=$(grep -lx '  pack: design' "$LIB"/.agents/skills/*/SKILL.md | wc -l)
tp_design=$(grep -c '"pack": "design"' "$LIB/skills-lock.json")
check "design pack resolves third-party"    test "$(grep -c 'would install' <<< "$o")" -eq "$((own_design + tp_design))"
check "design pack includes the router"     has "$o" 'design-baseline'

echo "== third-party.sh"
# Copy every skill pinned in skills-lock.json, so the list never goes stale when a third-party skill is added.
L2="$T/lib2"; mkdir -p "$L2/.agents/skills"; cp "$LIB/skills-lock.json" "$L2/"
for s in $(grep -oE '^    "[a-z0-9-]+": \{' "$LIB/skills-lock.json" | grep -oE '[a-z0-9-]+'); do cp -R "$LIB/.agents/skills/$s" "$L2/.agents/skills/"; done
check "verify passes on pristine copies"    env LIB_ROOT="$L2" bash "$LIB/scripts/third-party.sh" verify
sed -i 's/$/\r/' "$L2/.agents/skills/animation-performance/SKILL.md"
check "CRLF checkout is not tampering"      env LIB_ROOT="$L2" bash "$LIB/scripts/third-party.sh" verify
echo "x" >> "$L2/.agents/skills/animate/SKILL.md"
check "verify detects an edited skill"      bash -c "! LIB_ROOT='$L2' bash '$LIB/scripts/third-party.sh' verify"

echo "== scan.sh"
S="$T/scan"; mkdir -p "$S/src" "$S/.github/workflows" "$S/clean"
cat > "$S/src/pay.test.ts" <<'EOS'
describe('pay', () => {
  it.only('focused tautology', () => { expect(1).toBe(1); });
  it('no assertion', () => { run(1); });
  it('same var', () => { const x = run(3); expect(x).toBe(x); });
  it.skip('skipped', () => {});
  it('async not awaited', () => { expect(f()).resolves.toBe(1); });
});
EOS
FAKE_OPENAI_KEY="sk-proj-""abcdefghijklmnopqrstuvwxyz0123456789"
cat > "$S/src/pay.ts" <<EOS
export const pay = (n: number) => (process.env.NODE_ENV === 'test' ? 42 : n * 2);
const KEY = '${FAKE_OPENAI_KEY}';
EOS
cat > "$S/.github/workflows/ci.yml" <<'EOS'
jobs:
  t:
    steps:
      - run: npm test || true
EOS
printf 'it("good", () => { expect(pay(21)).toBe(42); });\n' > "$S/clean/good.test.ts"
o=$(timeout 60 bash "$SCAN" tests "$S" 2>&1)
check "tests: focused test"                 has "$o" 'focused test'
check "tests: tautology"                    has "$o" 'tautological'
check "tests: no assertion"                 has "$o" 'without any assertion'
check "tests: skipped test"                 has "$o" 'skipped or disabled'
check "tests: unawaited promise"            has "$o" 'neither awaited'
check "tests: test-aware production code"   has "$o" 'branches on test execution'
check "tests: CI forced success"            has "$o" 'forced to succeed'
oc=$(timeout 60 bash "$SCAN" tests "$S/clean" 2>&1)
check "tests: clean file has no findings"   bash -c "! grep -qE '^\\[(HIGH|MEDIUM)\\]' <<< '$oc'"
RS="$T/rs"; mkdir -p "$RS/src"
cat > "$RS/src/lib.rs" <<'EOS'
pub fn a(n: i64) -> i64 { n }
fn check(n: i64) { assert_eq!(a(n), n + 0); }
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn good() { let j = r#"{"a": {"#; assert_eq!(j.len(), 7); let c = '{'; assert_ne!(c, '}'); }
    #[test]
    fn delegates() { check(2); }
    #[test]
    fn empty() { let _ = a(1); }
    #[test]
    fn taut() { let x = a(1); assert_eq!(x, x); }
    #[test]
    fn truth() { assert!(true, "x"); }
    #[tokio::test]
    async fn weak() {
        assert!(run().is_ok());
    }
    #[test]
    fn cond() { if let Ok(v) = run() { assert_eq!(v, 1); } }
    #[test]
    #[ignore]
    fn ign() { assert_eq!(a(1), 1); }
    #[test]
    #[should_panic(expected = "x")]
    fn panics() { a(1); }
    #[test]
    fn early() { if a(1) == 1 { return; } assert_eq!(a(2), 2); }
}
EOS
o=$(timeout 60 bash "$SCAN" tests "$RS" 2>&1)
check "tests (rust): no assertion"          has "$o" 'without any assertion .*: empty$'
check "tests (rust): tautologies"           test "$(grep -cE 'tautological .*: (taut|truth)$' <<< "$o")" -eq 2
check "tests (rust): weak assertion"        has "$o" 'only weak assertions .*: weak$'
check "tests (rust): conditional assertion" has "$o" 'conditional assertion .*: cond$'
check "tests (rust): early return"          has "$o" 'early return .*: early$'
check "tests (rust): ignored, no reason"    has "$o" 'ignored test without a reason.*: ign$'
check "tests (rust): honest tests are clean" bash -c "! grep -qE ': (good|delegates|panics|check)\$' <<< '$o'"
check "tests (rust): counts them"           has "$o" 'Rust tests: 10, ignored: 1'
o=$(timeout 60 bash "$SCAN" secrets "$S" 2>&1)
check "secrets: detects a project key"      has "$o" 'secrets'
check "secrets: output is redacted"         bash -c "! grep -q 'abcdefghijklmnopqrstuvwxyz0123456789' <<< '$o'"
M="$T/meta"; mkdir -p "$M"
cat > "$M/wh.ts" <<'EOS'
const VERIFY_TOKEN = 'mytoken123';
app.get('/wh', (req, res) => { if (req.query['hub.verify_token'] === VERIFY_TOKEN) res.send(req.query['hub.challenge']); });
app.post('/wh', (req, res) => { handle(req.body); res.sendStatus(200); });
EOS
o=$(timeout 60 bash "$SCAN" meta "$M" 2>&1)
check "meta: unsigned webhook"              has "$o" 'X-Hub-Signature-256'
check "meta: hard-coded verify token"       has "$o" 'hard-coded verify token'
A="$T/ai"; mkdir -p "$A"
printf "'use client';\nconst c = new OpenAI({ apiKey: '%s', dangerouslyAllowBrowser: true });\n" "$FAKE_OPENAI_KEY" > "$A/c.tsx"
o=$(timeout 60 bash "$SCAN" ai "$A" 2>&1)
check "ai: browser-side provider use"       has "$o" 'dangerouslyAllowBrowser'
check "ai: key redacted in output"          bash -c "! grep -q 'abcdefghijklmnopqrstuvwxyz0123456789' <<< '$o'"
E="$T/empty"; mkdir -p "$E"
for c in tests traceability meta ai seo adsense analytics compose; do check "empty dir does not hang: $c" timeout 30 bash "$SCAN" "$c" "$E"; done
check "unknown check exits 2"               bash -c "timeout 10 bash '$SCAN' bogus >/dev/null 2>&1; test \$? -eq 2"

echo "== red-green.sh"
mkrepo() { rm -rf "$T/rg" && mkdir "$T/rg" && cd "$T/rg" && git init -q . && printf '#!/bin/sh\necho $(( $1 - $2 ))\n' > calc.sh && git add -A && git commit -qm base; }
mkrepo; printf '#!/bin/sh\necho $(( $1 + $2 ))\n' > calc.sh
printf '#!/bin/sh\n[ "$(sh calc.sh 2 3)" = 5 ]\n' > test_calc.sh
timeout 120 bash "$RG" --cmd "sh test_calc.sh" >/tmp/rg.$$ 2>&1; rc=$?
check "honest test proven fail-to-pass"     test "$rc" -eq 0
check "working tree restored byte for byte" test "$(cat calc.sh)" = "$(printf '#!/bin/sh\necho $(( $1 + $2 ))')"
mkrepo; printf '#!/bin/sh\necho $(( $1 + $2 ))\n' > calc.sh; printf '#!/bin/sh\ntrue\n' > test_calc.sh
timeout 120 bash "$RG" --cmd "sh test_calc.sh" >/tmp/rg.$$ 2>&1; rc=$?
check "vacuous test is rejected"            test "$rc" -eq 1
mkrepo; printf '#!/bin/sh\ntrue\n' > test_x.sh
timeout 60 bash "$RG" --cmd "sh test_x.sh" >/tmp/rg.$$ 2>&1; rc=$?
check "no production change: exit 3"        test "$rc" -eq 3
rm -f /tmp/rg.$$; cd "$LIB"

echo "== mutate-switch.py"
PY=$(command -v python3 || command -v python || true); [ -n "$PY" ] && ! "$PY" -c '' >/dev/null 2>&1 && PY=$(command -v python || true)
if ! command -v cargo >/dev/null 2>&1 || [ -z "$PY" ]; then
  echo "  skip  no cargo or no python here: mutate-switch.py was NOT tested"
else
  K="$T/ms"; mkdir -p "$K/main/app/src" "$K/main/app/tests"; cd "$K/main" && git init -q . && git config core.autocrlf false && printf 'target/\nCargo.lock\n' > .gitignore
  printf '[package]\nname = "app"\nversion = "0.1.0"\nedition = "2021"\n[workspace]\n' > app/Cargo.toml
  cat > app/src/lib.rs <<'EOS'
//! Fixture: "ñandú" checks byte offsets after non-ASCII text.
pub mod extra;
const LIMIT: i64 = 5 + 5;
pub fn allowed(n: i64) -> bool { /* ñ */ n >= 0 && n < LIMIT }
pub fn kind(n: i64) -> &'static str { match n { 0 => "zero", x if x < 0 => "negative", _ => "other" } }
pub fn count(n: i64) -> i64 { let mut i = 0; while i < n { i = i + 1; } i }
pub fn text(s: Option<String>) -> impl Iterator<Item = char> { s.unwrap_or_default().chars().collect::<Vec<_>>().into_iter() }
pub fn weak(n: i64) -> i64 { n * 2 }
pub fn unused(a: bool) -> bool { !a }
pub fn joined(a: &str, b: &str) -> String { a.to_string() + b }
#[cfg(test)]
mod tests {
    #[test]
    fn kinds() { assert_eq!((super::kind(0), super::kind(-1), super::kind(3)), ("zero", "negative", "other")); }
}
EOS
  printf 'pub fn double(n: i64) -> i64 { n + n }\n' > app/src/extra.rs
  cat > app/tests/api.rs <<'EOS'
#[test] fn limits() { assert!(app::allowed(0) && app::allowed(9) && !app::allowed(-1) && !app::allowed(10)); }
#[test] fn counts() { assert_eq!((app::count(0), app::count(3)), (0, 3)); }
#[test] fn weak_runs() { let _ = app::weak(2); }
#[test] fn joins() { assert_eq!(app::joined("a", "b"), "ab"); }
#[test] #[ignore] fn ignored() { panic!("ignored tests stay out"); }
EOS
  git add -A && git commit -qm base && git worktree add -q --detach "$K/wt" HEAD
  MS() { "$PY" "$LIB/scripts/audit/mutate-switch.py" --worktree "$1" --crate app --out "$K/out" --min-timeout 3 "${@:2}" 2>&1; }
  o=$(MS "$K/main"); rc=$?
  check "refuses the main working tree"     test "$rc" -eq 2
  o=$(MS "$K/wt"); rc=$?; R=$(cat "$K/out/results.tsv" 2>/dev/null)
  [ -n "$R" ] || echo "$o" | tail -20
  check "exit 1 while a survivor is open"   test "$rc" -eq 1
  check "kill names the failing test"       has "$R" '^KILLED	test:api::limits	lib.rs:4:[0-9]+:>= -> >	allowed'
  check "deleted match arm is killed"       has "$R" '^KILLED	lib:app::tests::kinds	lib.rs:5:[0-9]+:delete arm 0'
  check "endless loop is a timeout"         has "$R" '^TIMEOUT	.*lib.rs:6:[0-9]+:\+ -> -'
  check "weak test leaves a survivor"       has "$R" '^SURVIVED	.*lib.rs:8:[0-9]+:\* -> /'
  check "unreached code is reported"        has "$R" '^NO-COVERAGE		lib.rs:9:[0-9]+:delete !'
  check "mutants that do not compile drop"  grep -q 'lib.rs:10:.*+ -> -' "$K/out/excluded.txt"
  check "constants are left alone"          bash -c "! grep -q 'lib.rs:3:' '$K/out/mutants.tsv'"
  check "sources restored byte for byte"    test -z "$(git -C "$K/wt" status --porcelain)"
  grep -E '^(SURVIVED|NO-COVERAGE)' "$K/out/results.tsv" | awk -F'\t' '{print $3 "\tfixture reason"}' > "$K/accepted.tsv"
  o=$(MS "$K/wt" --resume --accepted "$K/accepted.tsv"); rc=$?
  check "survivors with a reason: exit 0"   test "$rc" -eq 0
  check "--resume keeps earlier kills"      has "$o" 'kills kept from the previous run'
  sed -i '1s/\t.*/\t/' "$K/accepted.tsv"
  o=$(MS "$K/wt" --resume --accepted "$K/accepted.tsv"); rc=$?
  check "an empty reason does not count"    test "$rc" -eq 1
  printf 'pub fn double(n: i64) -> i64 { n + n }\npub fn half(n: i64) -> i64 { n / 2 }\n' > "$K/wt/app/src/extra.rs"
  printf 'pub fn fresh(n: i64) -> i64 { n - 1 }\n' > "$K/wt/app/src/fresh.rs"; sed -i 's/^pub mod extra;/pub mod extra; pub mod fresh;/' "$K/wt/app/src/lib.rs"
  o=$(MS "$K/wt" --diff HEAD)
  check "--diff keeps to changed lines"     test "$(cut -f2 "$K/out/mutants.tsv" | cut -d: -f1,2 | sort -u | tr '\n' ' ')" = "extra.rs:2 fresh.rs:1 "
  printf '#[test] fn red() { assert_eq!(app::weak(2), 5); }\n' > "$K/wt/app/tests/red.rs"
  o=$(MS "$K/wt"); rc=$?
  check "a red base stops the run"          bash -c "test $rc -eq 2 && grep -q 'base is red' <<< '$(tr -d "'" <<< "$o")'"
  cd "$LIB"
fi

echo "== skill-sync.sh"
O="$T/ovl"; mkdir -p "$O"; cd "$O" && git init -q .
timeout 120 bash "$LIB/scripts/install.sh" --target "$O" --packs security >/dev/null 2>&1
mkdir -p .agents/skills/rate-limits src/mw
{ cat <<'EOS'
---
name: rate-limits
description: Request throttling of this API. Read before touching `src/mw/limiter.ts` or the `RATE_LIMIT_*` variables.
metadata:
  kind: project
  extends: rate-limiting
---

# Rate limits

## Purpose and scope

Every route has a default limit.

## Files

```
src/mw/limiter.ts   limiter factory
```

## Control coverage

| ID | Status | Evidence | Notes |
|---|---|---|---|
EOS
awk '/^## Controls/{f=1;next} /^## /{f=0} f' .agents/skills/rate-limiting/SKILL.md | grep -E '^\| SEC-02\.[0-9]+ \|' | awk -F'|' '{gsub(/ /,"",$2); printf "| %s | n/a | | test fixture |\n", $2}'
cat <<'EOS'

## Common errors / traps

- Mount new routers behind the limiter.

## Upstream candidates

- [ ] `rate-limiting`: a lesson for the library
EOS
} > .agents/skills/rate-limits/SKILL.md
echo "// l" > src/mw/limiter.ts; git add -A; git commit -qm base
check "lint accepts a valid project skill"  timeout 60 bash "$SS" lint
cp .agents/skills/rate-limits/SKILL.md /tmp/rl.$$
sed -i '0,/| SEC-02.1 | n\/a | | test fixture |/s//| SEC-02.1 | met | | |/' .agents/skills/rate-limits/SKILL.md
check "lint rejects 'met' without evidence" bash -c "timeout 60 bash '$SS' lint >/dev/null 2>&1; test \$? -eq 1"
cp /tmp/rl.$$ .agents/skills/rate-limits/SKILL.md; rm -f /tmp/rl.$$
echo "// edit" >> src/mw/limiter.ts
o=$(timeout 60 bash "$SS" changed 2>&1)
check "changed flags a stale skill"         has "$o" 'STALE'
o=$(SKILL_SYNC_ACK=rate-limits timeout 60 bash "$SS" changed 2>&1)
check "changed accepts an acknowledgement"  has "$o" 'acknowledged'
check "refs passes when paths exist"        timeout 60 bash "$SS" refs
check "harvest lists upstream candidates"   bash -c "timeout 30 bash '$LIB/scripts/harvest.sh' '$O' | grep -q 'a lesson for the library'"
cd "$LIB"

echo "== cdn-allowlist.sh"
CD="$T/cdn"; mkdir -p "$CD"
printf '198.51.100.0/24\n203.0.113.0/24\n192.0.2.0/24\n192.0.2.128/25\n198.18.0.0/15\n' > "$CD/v4"; printf '2001:db8::/32\n2001:db8:1::/48\n2001:db8:2::/48\n' > "$CD/v6"
AL="$LIB/.agents/skills/container-vps-hardening/scripts/cdn-allowlist.sh"
export CDN_IPS_V4_FILE="$CD/v4" CDN_IPS_V6_FILE="$CD/v6"
check "generates the allowlist"             timeout 30 bash "$AL" --out "$CD/out.yml"
o=$(timeout 30 bash "$AL" --out "$CD/out.yml" 2>&1)
check "second run reports unchanged"        has "$o" 'unchanged'
printf '999.1.1.0/24\n203.0.113.0/24\n192.0.2.0/24\n192.0.2.128/25\n198.18.0.0/15\n' > "$CD/bad4"
check "rejects an invalid entry"            bash -c "CDN_IPS_V4_FILE='$CD/bad4' timeout 30 bash '$AL' --out '$CD/out.yml' >/dev/null 2>&1; test \$? -eq 1"
check "keeps the last good file on failure" test "$(grep -c '^          - ' "$CD/out.yml")" -eq 8
unset CDN_IPS_V4_FILE CDN_IPS_V6_FILE

echo "== games: shared Blender script"
BA="$LIB/.agents/skills/web-game-dev/scripts/blender_polish.py"; BB="$LIB/.agents/skills/desktop-game-dev/scripts/blender_polish.py"
check "both copies are identical"           cmp -s "$BA" "$BB"
PY=""; for c in python3 python; do "$c" -c 'import sys; sys.exit(sys.version_info < (3, 10))' >/dev/null 2>&1 && { PY="$c"; break; }; done
if [ -n "$PY" ]; then check "the script is valid Python" "$PY" -c 'import ast, sys; ast.parse(open(sys.argv[1], encoding="utf-8").read())' "$BA"; else echo "  skip  no Python 3.10+: syntax of blender_polish.py not checked"; fi

echo "== library structure"
check "validate.sh passes"                  bash "$LIB/scripts/validate.sh"

echo
echo "selftest: $PASS passed, $FAILN failed"
[ "$FAILN" -eq 0 ]

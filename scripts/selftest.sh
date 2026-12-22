#!/usr/bin/env bash
# Regression tests for the library's own tools: install.sh, scan.sh, red-green.sh, skill-sync.sh, harvest.sh, cdn-allowlist.sh.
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

echo "== library structure"
check "validate.sh passes"                  bash "$LIB/scripts/validate.sh"

echo
echo "selftest: $PASS passed, $FAILN failed"
[ "$FAILN" -eq 0 ]

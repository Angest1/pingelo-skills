#!/usr/bin/env bash
# Structural validation of the skill library. Dependency-free (bash + coreutils + grep).
# Usage: bash scripts/validate.sh   -> exit 0 when every check passes, 1 otherwise.
set -u
cd "$(dirname "$0")/.." || exit 1

errors=0
fail() {
  echo "FAIL: $*"
  errors=$((errors + 1))
}

SECTIONS=(
  "Purpose & Scope"
  "When to Use"
  "Preconditions & Inputs"
  "Discovery Phase"
  "Workflow & Method"
  "Outputs & Artifacts"
  "Safe Actions & Guardrails"
  "Validation & Verification"
  "Failure Handling & Rollback"
  "Success Criteria"
  "Anti-Patterns & Traps"
  "Lightweight Variant"
)
REGISTRIES=(AGENTS.md templates/AGENTS.md README.md)
# Guardrail skills (metadata kind: guardrail) use a shorter, control-oriented anatomy. See docs/guardrail-skills.md.
GSECTIONS=(
  "Purpose & Scope"
  "Applies When"
  "Controls"
  "Detection"
  "Fix Recipes"
  "Verification"
  "Anti-Patterns & Traps"
  "Remediation Prompt"
)
GPACKS="legal security ops mobile growth quality integrations desktop design games"
ROUTER_FILES=()
guardrail_count=0
ALL_IDS_FILE=$(mktemp)
trap 'rm -f "$ALL_IDS_FILE"' EXIT

# 1. Skill anatomy and registration
skill_count=0
for dir in .agents/skills/*/; do
  name=$(basename "$dir")
  file="${dir}SKILL.md"
  # Los skills de terceros instalados con `skills add` se fijan en skills-lock.json y no siguen la plantilla propia
  if [ -f skills-lock.json ] && grep -qF "\"$name\": {" skills-lock.json; then continue; fi
  if [ ! -f "$file" ]; then
    fail "$name: missing SKILL.md"
    continue
  fi
  [ "$(head -n 1 "$file")" = "---" ] || fail "$name: frontmatter must start on line 1"
  grep -qx "name: $name" "$file" || fail "$name: frontmatter 'name' must equal the directory name"
  grep -qE '^description: .{40,}' "$file" || fail "$name: frontmatter 'description' missing or too short"

  if grep -qx '  kind: guardrail' "$file"; then
    guardrail_count=$((guardrail_count + 1))
    pack=$(grep -m1 -E '^  pack: ' "$file" | sed 's/^  pack: //')
    case " $GPACKS " in *" $pack "*) ;; *) fail "$name: metadata pack must be one of: $GPACKS (got '$pack')" ;; esac
    for section in "${GSECTIONS[@]}"; do
      grep -qxF "## $section" "$file" || fail "$name: missing guardrail section '## $section'"
    done
    rows=$(grep -cE '^\| (LEG|SEC|OPS|ANA|ADS|SEO|GRW|TST|MET|AI|DSK|DSN|GAM)-[0-9]{2}\.[0-9]+ \| .+ \| [CHML] \|$' "$file")
    [ "$rows" -ge 3 ] || fail "$name: Controls table needs at least 3 rows like '| SEC-01.1 | rule | H |' (found $rows)"
    badids=$(awk '/^## Controls/{f=1;next} /^## /{f=0} f' "$file" | grep -E '^\| [A-Z]{2,4}-[0-9]{2}\.[0-9]+ \|' | grep -vE '^\| (LEG|SEC|OPS|ANA|ADS|SEO|GRW|TST|MET|AI|DSK|DSN|GAM)-' | awk -F'|' '{gsub(/ /,"",$2); print $2}' | tr '\n' ' ')
    [ -z "$badids" ] || fail "$name: control IDs with an unknown prefix (allowed: LEG SEC OPS ANA ADS SEO GRW TST MET AI DSK DSN GAM): $badids"
    grep -E '^\| (LEG|SEC|OPS|ANA|ADS|SEO|GRW|TST|MET|AI|DSK|DSN|GAM)-[0-9]{2}\.[0-9]+ \|' "$file" | awk -F'|' '{gsub(/ /,"",$2); print $2}' >> "$ALL_IDS_FILE"
    # Remediation Prompt section must reference existing prompt files
    refs=$(awk '/^## Remediation Prompt/{f=1;next} /^## /{f=0} f' "$file" | grep -oE 'prompts/remediation/[0-9]{2}-[a-z0-9-]+\.md' | sort -u)
    [ -n "$refs" ] || fail "$name: Remediation Prompt section must cite prompts/remediation/NN-*.md"
    for r in $refs; do [ -f "$r" ] || fail "$name: cited prompt does not exist: $r"; done
    if grep -qx '  role: router' "$file"; then
      ROUTER_FILES+=("$file")
      for registry in "${REGISTRIES[@]}"; do
        grep -qF ".agents/skills/$name/SKILL.md" "$registry" || fail "$name: router not registered in $registry"
      done
    fi
  else
    skill_count=$((skill_count + 1))
    for section in "${SECTIONS[@]}"; do
      grep -qxF "## $section" "$file" || fail "$name: missing section '## $section'"
    done
    for registry in "${REGISTRIES[@]}"; do
      grep -qF ".agents/skills/$name/SKILL.md" "$registry" || fail "$name: not registered in $registry"
    done
  fi
done

# 1b. Non-router guardrails must appear in a router skill index; control IDs must be unique
for dir in .agents/skills/*/; do
  name=$(basename "$dir"); file="${dir}SKILL.md"
  [ -f "$file" ] && grep -qx '  kind: guardrail' "$file" && ! grep -qx '  role: router' "$file" || continue
  found=0
  for r in "${ROUTER_FILES[@]}"; do grep -qF "\`$name\`" "$r" && found=1; done
  [ "$found" -eq 1 ] || fail "$name: guardrail skill not listed in any router skill (compliance-scoping, hardening-baseline, growth-baseline, desktop-app-hardening, design-baseline or compliance-gate)"
done
# 1d. Control IDs are stable: every ID ever issued stays in the skills (or is explicitly retired)
if [ -f docs/control-ids.txt ]; then
  while read -r id flag; do
    case "$id" in ''|'#'*) continue ;; esac
    if ! grep -qF "| $id |" .agents/skills/*/SKILL.md 2>/dev/null; then
      [ "$flag" = "retired" ] || fail "control ID removed without retiring it: $id (mark '$id retired' in docs/control-ids.txt and explain in CHANGELOG)"
    fi
  done < docs/control-ids.txt
  for id in $(sort -u "$ALL_IDS_FILE"); do
    grep -qE "^$id( |\$)" docs/control-ids.txt || fail "control ID not recorded in docs/control-ids.txt (run scripts/gen-catalog.sh): $id"
  done
else
  fail "docs/control-ids.txt is missing (run scripts/gen-catalog.sh)"
fi
dups=$(sort "$ALL_IDS_FILE" | uniq -d)
[ -z "$dups" ] || fail "duplicate control IDs: $(echo "$dups" | tr '\n' ' ')"

# 1c. Every remediation prompt is listed in its README
for pf in prompts/remediation/[0-9][0-9]-*.md; do
  [ -f "$pf" ] || continue
  grep -qF "\`$(basename "$pf")\`" prompts/remediation/README.md || fail "$(basename "$pf"): not listed in prompts/remediation/README.md"
done

# 2. Registries must not point at skills that do not exist
for registry in "${REGISTRIES[@]}"; do
  while IFS= read -r ref; do
    [ -f "$ref" ] || fail "$registry: references missing skill file $ref"
  done < <(grep -oE '\.agents/skills/[a-z0-9-]+/SKILL\.md' "$registry" | sort -u)
done

# 3. Skill counts stated in prose must match the library
while IFS= read -r hit; do
  stated=$(echo "$hit" | grep -oE '[0-9]+' | tail -n 1)
  [ "$stated" = "$skill_count" ] || fail "stale skill count ($stated, expected $skill_count): $hit"
done < <(grep -rnoE '[0-9]+ (Universal Engineering Skills|Universal Skills|production-grade engineering skills)|all [0-9]+ skills' \
  --include='*.md' --exclude=CHANGELOG.md . | sed -E 's/all ([0-9]+) skills/all skills \1/')

# 3b. Guardrail count stated in prose must match
while IFS= read -r hit; do
  stated=$(echo "$hit" | grep -oE '[0-9]+' | tail -n 1)
  [ "$stated" = "$guardrail_count" ] || fail "stale guardrail count ($stated, expected $guardrail_count): $hit"
done < <(grep -rnoE '[0-9]+ Guardrail Skills' --include='*.md' --exclude=CHANGELOG.md .)

# Third-party skills (pinned in skills-lock.json) keep their upstream text: excluded from the prose checks below, verified by hash instead
TP_EXCL=(); TP_PATHS=()
for n in $(bash scripts/third-party.sh list); do TP_EXCL+=(--exclude-dir="$n"); TP_PATHS+=(-not -path "./.agents/skills/$n/*"); grep -qF "\`$n\`" THIRD-PARTY-NOTICES.md || fail "$n: third-party skill not credited in THIRD-PARTY-NOTICES.md"; done
while IFS= read -r problem; do [ -z "$problem" ] || fail "$problem"; done < <(bash scripts/third-party.sh verify)

# 4. Relative Markdown links must resolve
while IFS= read -r file; do
  base=$(dirname "$file")
  while IFS= read -r target; do
    target=${target#](}
    target=${target%)}
    target=${target%%#*}
    case "$target" in
      "" | http://* | https://* | mailto:*) continue ;;
    esac
    [ -e "$base/$target" ] || fail "$file: broken link -> $target"
  done < <(grep -oE '\]\([^) ]+\)' "$file")
done < <(find . -name '*.md' -not -path './.git/*' "${TP_PATHS[@]}")

# 5. Agnosticism leaks in reusable material
if grep -rnE '[A-Za-z]:\\\\|/home/[a-z]|/Users/[A-Za-z]' "${TP_EXCL[@]}" .agents/skills templates; then
  fail "absolute machine paths found in .agents/skills/ or templates/"
fi

# 6. Plain-text notation only (no LaTeX: it does not render for most agents and viewers)
if grep -rnE '\$\$|\\(long)?(left|right)arrow|\\text\{' --include='*.md' --exclude=CHANGELOG.md "${TP_EXCL[@]}" .; then
  fail "LaTeX notation found; use plain arrows and inline code"
fi

# 7. reframe-game, reframe-app and video-prod: size budget, anchors, presets and technique names
if command -v node >/dev/null 2>&1; then
  while IFS= read -r problem; do [ -z "$problem" ] || fail "$problem"; done < <(node scripts/check-reframe-skills.mjs 2>&1 | grep -vE '^(reframe-game|reframe-app|video-prod): OK')
else
  echo "skip: no node here, reframe-game, reframe-app and video-prod were NOT checked"
fi

if [ "$errors" -gt 0 ]; then
  echo "validate: $errors problem(s) across $skill_count universal and $guardrail_count guardrail skills"
  exit 1
fi
echo "validate: OK ($skill_count universal skills, $guardrail_count guardrail skills, registries, counts, links, notation)"

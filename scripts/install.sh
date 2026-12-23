#!/usr/bin/env bash
# Install pingelo-skills packs into a project, with a lock file for drift detection.
# Run from Git Bash, WSL, macOS or Linux. Dependency-free (bash, cp, find, sha256sum or shasum).
#
# Usage:
#   scripts/install.sh --target ../my-project [--packs core,legal,security,ops,quality,mobile,growth,integrations,desktop,design,games|all] [--skills a,b] [--exclude c,d] [--remediation] [--mirror claude] [--dry-run]
#   scripts/install.sh --target ../my-project --check      # report drift against the lock and the library version
#   --agents-md creates AGENTS.md from the template with only the routing rows of installed skills (if AGENTS.md exists, writes .agents/AGENTS.routing.md to merge)
#   --skills installs exactly the named skills (plus --packs when both are given); --exclude removes names; without selection options the lock's selection is reused
#   --force overwrites skills that were modified locally or that share a name with a project skill (default: skip them)
#
# Packs: core (universal procedure skills), legal, security (+ security-audit), ops, quality (tests), mobile, growth (analytics, ads, search), integrations (Meta, WhatsApp, AI providers; conditional), desktop, design, games (Three.js, Bevy; conditional). Default: core,legal,security,ops,quality.
set -eu

LIB="$(cd "$(dirname "$0")/.." && pwd)"
TARGET=""; DEFAULT_PACKS="core,legal,security,ops,quality"; PACKS=""; ONLY=""; EXCLUDE=""; REMEDIATION=0; MIRROR=""; DRY=0; CHECK=0; FORCE=0; AGENTSMD=0
while [ $# -gt 0 ]; do
  case "$1" in
    --target) TARGET="$2"; shift 2 ;;
    --packs) PACKS="$2"; shift 2 ;;
    --skills) ONLY="$2"; shift 2 ;;
    --exclude) EXCLUDE="$2"; shift 2 ;;
    --remediation) REMEDIATION=1; shift ;;
    --mirror) MIRROR="$2"; shift 2 ;;
    --dry-run) DRY=1; shift ;;
    --check) CHECK=1; shift ;;
    --force) FORCE=1; shift ;;
    --agents-md) AGENTSMD=1; shift ;;
    -h|--help) sed -n '2,12p' "$0"; exit 0 ;;
    *) echo "unknown option: $1"; exit 2 ;;
  esac
done
[ -n "$TARGET" ] || { echo "--target is required"; exit 2; }
[ -d "$TARGET" ] || { echo "target directory does not exist: $TARGET"; exit 2; }
TARGET="$(cd "$TARGET" && pwd)"
VERSION="$(cat "$LIB/VERSION" 2>/dev/null || echo unknown)"
LOCK="$TARGET/.agents/pingelo.lock"
lock_field() { [ -f "$LOCK" ] && tr -d '\r' < "$LOCK" | grep -m1 "^$1=" | cut -d= -f2- || true; }
if [ -z "$PACKS$ONLY$EXCLUDE" ] && [ -f "$LOCK" ]; then PACKS="$(lock_field packs)"; ONLY="$(lock_field skills)"; EXCLUDE="$(lock_field exclude)"; fi
[ -n "$PACKS$ONLY" ] || PACKS="$DEFAULT_PACKS"
[ "$PACKS" = "all" ] && PACKS="core,legal,security,ops,quality,mobile,growth,integrations,desktop,design,games"
for n in $(echo "$ONLY,$EXCLUDE" | tr ',' ' '); do [ -f "$LIB/.agents/skills/$n/SKILL.md" ] || { echo "unknown skill: $n"; exit 2; }; done

sha() { if command -v sha256sum >/dev/null 2>&1; then sha256sum; else shasum -a 256; fi; }
dir_hash() { (cd "$1" && find . -type f -print0 | sort -z | xargs -0 cat | sha | cut -d' ' -f1); }

skill_pack() { # prints the pack of a skill directory name
  local name="$1" f="$LIB/.agents/skills/$1/SKILL.md"
  local tp; tp=$(bash "$LIB/scripts/third-party.sh" field "$name" pack 2>/dev/null); if [ -n "$tp" ]; then echo "$tp"; return; fi
  local p; p=$(grep -m1 -E '^  pack: ' "$f" 2>/dev/null | sed 's/^  pack: //')
  [ -n "$p" ] && echo "$p" || echo core
}

selected_skills() {
  for d in "$LIB"/.agents/skills/*/; do
    n=$(basename "$d")
    case ",$EXCLUDE," in *",$n,"*) continue ;; esac
    case ",$ONLY," in *",$n,"*) echo "$n"; continue ;; esac
    [ -n "$PACKS" ] || continue
    p=$(skill_pack "$n")
    case ",$PACKS," in *",$p,"*) echo "$n" ;; esac
  done
}

if [ "$CHECK" -eq 1 ]; then
  [ -f "$LOCK" ] || { echo "no lock file at $LOCK (nothing installed by this script)"; exit 1; }
  lock_version=$(grep -m1 '^version=' "$LOCK" | cut -d= -f2)
  echo "installed library version: $lock_version | current library version: $VERSION"
  [ "$lock_version" = "$VERSION" ] || echo "OUTDATED: run install.sh again to update"
  drift=0
  while IFS='=' read -r key val; do
    case "$key" in skill:*)
      n="${key#skill:}"
      if [ ! -d "$TARGET/.agents/skills/$n" ]; then echo "MISSING  $n"; drift=1; continue; fi
      cur=$(dir_hash "$TARGET/.agents/skills/$n")
      [ "$cur" = "$val" ] || { echo "MODIFIED $n (local edits differ from installed version)"; drift=1; }
    esac
  done < "$LOCK"
  [ "$drift" -eq 0 ] && echo "no local drift"
  exit "$drift"
fi

echo "pingelo-skills $VERSION -> $TARGET (packs: ${PACKS:-none}; skills: ${ONLY:-none}; exclude: ${EXCLUDE:-none})"
SKILLS=$(selected_skills)
[ -n "$SKILLS" ] || { echo "no skills selected"; exit 1; }
if [ "$DRY" -eq 1 ]; then echo "$SKILLS" | sed 's/^/would install: /'; [ "$REMEDIATION" -eq 1 ] && echo "would install: remediation prompts (gitignored)"; exit 0; fi

mkdir -p "$TARGET/.agents/skills" "$TARGET/.agents/audit"
# bash scripts must stay LF even on Windows checkouts (autocrlf would break them)
touch "$TARGET/.gitattributes"
for rule in ".agents/**/*.sh text eol=lf" ".agents/skills/** text=auto eol=lf" ".agents/skills/**/*.cmd text eol=crlf"; do grep -qxF "$rule" "$TARGET/.gitattributes" || echo "$rule" >> "$TARGET/.gitattributes"; done
{ echo "version=$VERSION"; echo "packs=$PACKS"; echo "skills=$ONLY"; echo "exclude=$EXCLUDE"; echo "installed=$(date -u +%Y-%m-%dT%H:%M:%SZ)"; } > "$LOCK.tmp"
for n in $SKILLS; do
  dest="$TARGET/.agents/skills/$n"
  if [ -d "$dest" ] && [ "$FORCE" -ne 1 ]; then
    oldh=""; [ -f "$LOCK" ] && oldh=$(grep -m1 "^skill:$n=" "$LOCK" | cut -d= -f2)
    if [ -z "$oldh" ]; then
      echo "  ! $n: SKIPPED (a skill with this name already exists and was not installed by this script; rename it or use --force)"; continue
    fi
    if [ "$(dir_hash "$dest")" != "$oldh" ]; then
      echo "  ! $n: SKIPPED (modified locally; move project knowledge into a project skill, or use --force to overwrite)"
      echo "skill:$n=$oldh" >> "$LOCK.tmp"; continue
    fi
  fi
  rm -rf "$dest"
  cp -R "$LIB/.agents/skills/$n" "$dest"
  echo "skill:$n=$(dir_hash "$dest")" >> "$LOCK.tmp"
  echo "  + $n"
done
# skills installed earlier but no longer selected stay in place and stay tracked
if [ -f "$LOCK" ]; then
  while IFS='=' read -r key val; do
    case "$key" in skill:*) n="${key#skill:}"; grep -q "^skill:$n=" "$LOCK.tmp" && continue
      [ -d "$TARGET/.agents/skills/$n" ] || continue
      echo "skill:$n=$val" >> "$LOCK.tmp"; echo "  - $n: no longer selected (left in place; delete the directory to remove it)" ;;
    esac
  done < "$LOCK"
fi
mv "$LOCK.tmp" "$LOCK"
if [ "$MIRROR" = "claude" ]; then # base skills in the lock plus the project's own skills
  mkdir -p "$TARGET/.claude/skills"
  for d in "$TARGET"/.agents/skills/*/; do
    n=$(basename "$d")
    grep -q "^skill:$n=" "$LOCK" || grep -qx '  kind: project' "$d/SKILL.md" 2>/dev/null || continue
    rm -rf "$TARGET/.claude/skills/$n"; cp -R "$TARGET/.agents/skills/$n" "$TARGET/.claude/skills/$n"
  done
fi
for tool in scan.sh skill-sync.sh red-green.sh; do cp "$LIB/scripts/audit/$tool" "$TARGET/.agents/audit/$tool"; chmod +x "$TARGET/.agents/audit/$tool"; done
mkdir -p "$TARGET/.agents/templates"; for t in "$LIB"/templates/*.md; do b=$(basename "$t"); [ "$b" = "AGENTS.md" ] || cp "$t" "$TARGET/.agents/templates/$b"; done

ensure_ignore() { # ensure_ignore <line>
  touch "$TARGET/.gitignore"
  grep -qxF "$1" "$TARGET/.gitignore" || echo "$1" >> "$TARGET/.gitignore"
}
if [ "$REMEDIATION" -eq 1 ]; then
  mkdir -p "$TARGET/.agents/remediation" "$TARGET/.agents/remediation-reports"
  cp "$LIB"/prompts/remediation/*.md "$TARGET/.agents/remediation/"
  ensure_ignore ".agents/remediation/"
  ensure_ignore ".agents/remediation-reports/"
  echo "  + remediation prompts in .agents/remediation/ (gitignored) ; reports go to .agents/remediation-reports/ (gitignored)"
fi
[ "$MIRROR" = "claude" ] && echo "  + mirrored skills to .claude/skills/ (copies; rerun install to update)"

# ---- AGENTS.md routing (only rows for skills that exist in the target)
if [ "$AGENTSMD" -eq 1 ]; then
  tmpl="$LIB/templates/AGENTS.md"
  prune() { # prints the template, dropping table rows that point to skills not installed in the target
    while IFS= read -r line; do
      case "$line" in
        "|"*".agents/skills/"*"/SKILL.md"*)
          name=$(echo "$line" | sed -E 's#.*\.agents/skills/([A-Za-z0-9_-]+)/SKILL\.md.*#\1#')
          [ -f "$TARGET/.agents/skills/$name/SKILL.md" ] && printf '%s\n' "$line" ;;
        *) printf '%s\n' "$line" ;;
      esac
    done < "$tmpl"
  }
  if [ ! -f "$TARGET/AGENTS.md" ]; then
    prune > "$TARGET/AGENTS.md"; echo "  + AGENTS.md created from the template (routing rows only for installed skills): fill in the project sections"
  else
    prune | grep -E '^\|.*\.agents/skills/' > "$TARGET/.agents/AGENTS.routing.md"
    echo "  = AGENTS.md already exists and was not touched: merge the routing rows from .agents/AGENTS.routing.md (only installed skills are listed)"
  fi
fi

projects=$(grep -lx '  kind: project' "$TARGET"/.agents/skills/*/SKILL.md 2>/dev/null | wc -l | tr -d ' ')
[ "$projects" -gt 0 ] && echo "  = $projects project skill(s) found and left untouched (check them: bash .agents/audit/skill-sync.sh lint)"
echo
echo "Next steps:"
[ -f "$TARGET/AGENTS.md" ] || echo "  - no AGENTS.md yet: rerun with --agents-md (or copy templates/AGENTS.md)"
[ "$AGENTSMD" -eq 1 ] || echo "  - merge the routing rows of the installed skills into AGENTS.md (rerun with --agents-md to generate them)"
echo "  - create docs/compliance-profile.md from .agents/templates/compliance-profile.md"
echo "  - as you build, record how this repo implements each base skill in a project skill (.agents/templates/project-skill.md); keep it in sync with: bash .agents/audit/skill-sync.sh changed"
[ "$REMEDIATION" -eq 1 ] && echo "  - start with .agents/remediation/00-run-all.md (one prompt per fresh agent session)"
echo "  - drift check later: scripts/install.sh --target $TARGET --check"

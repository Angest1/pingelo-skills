#!/usr/bin/env bash
# Library maintainer tool: collects "Upstream candidates" from the project skills of one or more projects,
# so generic lessons learned while building flow back into the base library.
#
# Usage: scripts/harvest.sh [--all] <project-dir> [<project-dir> ...]
#   default: unchecked candidates only ("- [ ] ..."); --all also lists promoted ones ("- [x] ...").
# Output is Markdown on stdout: pipe it to a file and work through it (see docs/living-skills.md, "Promotion").
set -u
ALL=0; PROJECTS=()
for a in "$@"; do case "$a" in --all) ALL=1 ;; *) PROJECTS+=("$a") ;; esac; done
[ "${#PROJECTS[@]}" -gt 0 ] || { sed -n '2,8p' "$0"; exit 2; }

echo "# Upstream candidates"
echo
echo "Collected $(date -u +%Y-%m-%d) from: ${PROJECTS[*]}"
total=0
for p in "${PROJECTS[@]}"; do
  [ -d "$p/.agents/skills" ] || { echo; echo "(skipped $p: no .agents/skills)"; continue; }
  name=$(basename "$(cd "$p" && pwd)")
  for f in "$p"/.agents/skills/*/SKILL.md; do
    grep -qx '  kind: project' "$f" 2>/dev/null || continue
    skill=$(basename "$(dirname "$f")")
    ext=$(grep -m1 -E '^[ ]*extends:' "$f" | sed -E 's/^[ ]*extends:[ ]*//')
    items=$(awk '$0=="## Upstream candidates"{s=1;next} /^## /{s=0} s' "$f" | grep -E '^- \[[ xX]\]')
    [ "$ALL" -eq 0 ] && items=$(echo "$items" | grep -E '^- \[ \]')
    [ -z "$items" ] && continue
    echo; echo "## $name / $skill (extends: ${ext:-none})"; echo
    echo "$items"
    total=$((total + $(echo "$items" | grep -c .)))
  done
done
echo
echo "Total: $total candidate(s)."

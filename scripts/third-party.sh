#!/usr/bin/env bash
# Third-party skills pinned in skills-lock.json: list, look up a field, hash, verify. Dependency-free (bash, awk, find, sha256sum or shasum).
# The content hash ignores carriage returns, so a CRLF checkout does not look like tampering.
#
# Usage:
#   scripts/third-party.sh list                 names of the pinned third-party skills
#   scripts/third-party.sh field <name> <key>   one string field of a pinned skill (pack, license, ref...)
#   scripts/third-party.sh hash <name>          content hash of the copy in this library
#   scripts/third-party.sh verify               every pinned copy must match its contentHash (exit 1 otherwise)
# Override the library root with LIB_ROOT (used by the self-test).
set -u
ROOT="${LIB_ROOT:-$(cd "$(dirname "$0")/.." && pwd)}"
LOCKFILE="$ROOT/skills-lock.json"
[ -f "$LOCKFILE" ] || { [ "${1:-}" = list ] && exit 0; echo "missing $LOCKFILE" >&2; exit 1; }

sha() { if command -v sha256sum >/dev/null 2>&1; then sha256sum; else shasum -a 256; fi; }
list() { tr -d '\r' < "$LOCKFILE" | grep -oE '^    "[a-z0-9-]+": \{' | sed -E 's/^ +"([a-z0-9-]+)".*/\1/'; }
field() { # field <name> <key>
  tr -d '\r' < "$LOCKFILE" | awk -v n="    \"$1\": {" -v k="      \"$2\": \"" '
    index($0, n) == 1 { f = 1; next }
    f && /^    }/ { exit }
    f && index($0, k) == 1 { v = substr($0, length(k) + 1); sub(/",?$/, "", v); print v; exit }'
}
hash_skill() {
  (cd "$ROOT/.agents/skills/$1" && find . -type f | LC_ALL=C sort | while IFS= read -r f; do printf '%s\n' "$f"; tr -d '\r' < "$f"; done) | sha | cut -d' ' -f1
}

case "${1:-}" in
  list) list ;;
  field) field "$2" "$3" ;;
  hash) hash_skill "$2" ;;
  verify)
    bad=0
    for n in $(list); do
      if [ ! -f "$ROOT/.agents/skills/$n/SKILL.md" ]; then echo "third-party: $n is pinned but not present"; bad=1; continue; fi
      for k in pack license contentHash; do [ -n "$(field "$n" "$k")" ] || { echo "third-party: $n has no '$k' in skills-lock.json"; bad=1; }; done
      [ "$(hash_skill "$n")" = "$(field "$n" contentHash)" ] || { echo "third-party: $n differs from its pinned contentHash (never edit vendored skills; update the pin only after reviewing the upstream diff)"; bad=1; }
    done
    exit "$bad" ;;
  *) sed -n '2,11p' "$0"; exit 2 ;;
esac

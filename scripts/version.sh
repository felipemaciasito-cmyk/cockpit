#!/usr/bin/env bash
# Usage : scripts/version.sh 0.1.11
# Met la même version dans .claude-plugin/plugin.json et hooks/lib/version.ts.
set -euo pipefail
v="${1:?usage: scripts/version.sh X.Y.Z}"
[[ "$v" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "version invalide : $v" >&2; exit 1; }
cd "$(dirname "$0")/.."
scripts/themes.sh
sed -i.bak -E "s/(\"version\": *\")[^\"]+\"/\1$v\"/" .claude-plugin/plugin.json && rm .claude-plugin/plugin.json.bak
sed -i.bak -E "s/(export const VERSION = ')[^']+'/\1$v'/" hooks/lib/version.ts && rm hooks/lib/version.ts.bak
grep -n '"version"' .claude-plugin/plugin.json
grep -n 'VERSION =' hooks/lib/version.ts

#!/usr/bin/env bash
# Usage : scripts/build.sh
# Prépare dans dist/ ce qui s'enregistre dans le compte claude.ai : le plugin cockpit
# (cockpit.plugin) et un skill par thème (cockpit-theme-<nom>.skill).
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir dist
git archive --format=zip -o dist/cockpit.plugin HEAD -- .claude-plugin/plugin.json commands hooks fx types LICENSE README.md tsconfig.json
for dir in themes/*/; do
  name="cockpit-theme-$(basename "$dir")"
  git archive --format=zip --prefix="$name/" -o "dist/$name.skill" "HEAD:${dir%/}"
done
ls dist

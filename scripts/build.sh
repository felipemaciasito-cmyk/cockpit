#!/usr/bin/env bash
# Usage : scripts/build.sh
# Prépare dans dist/ les archives à enregistrer avec « Save plugin » : cockpit seul, un plugin
# par thème, et cockpit-themes, qui les réunit tous.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir dist
git archive --format=zip -o dist/cockpit.plugin HEAD -- .claude-plugin/plugin.json commands hooks fx types LICENSE README.md tsconfig.json
all="$(mktemp -d)" && trap 'rm -rf "$all"' EXIT
mkdir -p "$all/.claude-plugin" "$all/cockpit-themes"
for dir in packs/*/; do
  name="$(python3 -c 'import json, sys; print(json.load(open(sys.argv[1]))["name"])' "$dir.claude-plugin/plugin.json")"
  git archive --format=zip -o "dist/$name.plugin" "HEAD:${dir%/}"
  cp "$dir"cockpit-themes/*.json "$all/cockpit-themes/"
done
version="$(python3 -c 'import json; print(json.load(open(".claude-plugin/plugin.json"))["version"])')"
cat > "$all/.claude-plugin/plugin.json" <<JSON
{ "name": "cockpit-themes", "version": "$version", "description": "Tous les thèmes de cockpit en un seul plugin.", "author": { "name": "felipemaciasito-cmyk" }, "license": "Elastic-2.0" }
JSON
printf '# Tous les thèmes de cockpit\n\nCe plugin réunit tous les thèmes de cockpit. Il ne contient aucun code : seulement un fichier `.json` par thème, dans `cockpit-themes/`. Il faut aussi le plugin cockpit, qui les trouve tout seul. Tape `/cockpit:theme` pour les voir.\n' > "$all/README.md"
(cd "$all" && zip -qr - .) > dist/cockpit-themes.plugin
ls dist

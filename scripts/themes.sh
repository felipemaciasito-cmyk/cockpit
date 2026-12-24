#!/usr/bin/env bash
# Usage : scripts/themes.sh
# Recopie themes/*/cockpit-theme.json dans tests/installed.ts : les tests ne peuvent pas lire de .json.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import glob, json, os
themes = {os.path.basename(os.path.dirname(p)): open(p, encoding='utf-8').read() for p in sorted(glob.glob('themes/*/cockpit-theme.json'))}
with open('tests/installed.ts', 'w', encoding='utf-8') as f:
    f.write('// Écrit par scripts/themes.sh depuis themes/ : ne pas modifier ici.\n\nexport const THEMES: Record<string, string> = ')
    f.write(json.dumps(themes, ensure_ascii=False, indent=2) + '\n')
print(f'tests/installed.ts : {len(themes)} thèmes')
PY

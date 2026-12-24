#!/usr/bin/env bash
# Usage : scripts/themes.sh
# Recopie themes/*/cockpit-theme.json et addons/*/cockpit-addon.json dans tests/installed.ts :
# les tests ne peuvent pas lire de .json.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import glob, json, os
def read(kind):
    return {os.path.basename(os.path.dirname(p)): open(p, encoding='utf-8').read() for p in sorted(glob.glob(f'{kind}s/*/cockpit-{kind}.json'))}
themes, addons = read('theme'), read('addon')
with open('tests/installed.ts', 'w', encoding='utf-8') as f:
    f.write('// Écrit par scripts/themes.sh depuis themes/ et addons/ : ne pas modifier ici.\n')
    for name, files in (('THEMES', themes), ('ADDONS', addons)):
        f.write(f'\nexport const {name}: Record<string, string> = ' + json.dumps(files, ensure_ascii=False, indent=2) + '\n')
print(f'tests/installed.ts : {len(themes)} thèmes, {len(addons)} AddOns')
PY

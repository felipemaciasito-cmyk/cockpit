#!/usr/bin/env bash
# Usage : scripts/packs.sh
# Recopie les packs de packs/*/cockpit-themes dans tests/packs.ts : les tests ne peuvent pas lire de .json.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
import glob, json, os
packs = {os.path.basename(p): open(p, encoding='utf-8').read() for p in sorted(glob.glob('packs/*/cockpit-themes/*.json'))}
with open('tests/packs.ts', 'w', encoding='utf-8') as f:
    f.write('// Écrit par scripts/packs.sh depuis packs/*/cockpit-themes : ne pas modifier ici.\n\nexport const PACKS: Record<string, string> = ')
    f.write(json.dumps(packs, ensure_ascii=False, indent=2) + '\n')
PY
echo "tests/packs.ts : $(grep -c '\.json":' tests/packs.ts) packs"

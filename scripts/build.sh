#!/usr/bin/env bash
# Usage : scripts/build.sh
# Prépare dans dist/ ce qui s'enregistre dans le compte claude.ai, depuis le dernier commit :
# cockpit.plugin, cockpit-5-themes.plugin (tous les thèmes et AddOns), « Thm. Nom.zip » par thème,
# « AdO. Nom.zip » par AddOn, et un ZIP qui les range.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf dist && mkdir dist
git archive --format=zip -o dist/cockpit.plugin HEAD -- .claude-plugin/plugin.json commands hooks fx types LICENSE README.md tsconfig.json
python3 - <<'PY'
import glob, json, os, subprocess, zipfile

def built(kind, prefix):
    """Un skill par dossier, en .zip (Safari sur iPad refuse les .skill) : le chemin du fichier, son nom affiché et son thème."""
    out = []
    for src in sorted(glob.glob(f'themes/skills/cockpit-{kind}-*/')):
        id = os.path.basename(os.path.dirname(src)).removeprefix(f'cockpit-{kind}-')
        data = json.load(open(f'{src}cockpit-{kind}.json', encoding='utf-8'))
        named = data['addons'][id].get('name') if kind == 'addon' else data.get('title')
        path = f'dist/{prefix}. {named or id.capitalize()}.zip'
        subprocess.run(['git', 'archive', '--format=zip', f'--prefix=cockpit-{kind}-{id}/', '-o', path, f'HEAD:{src.rstrip("/")}'], check=True)
        out.append((path, data))
    return out

themes, addons = built('theme', 'Thm'), built('addon', 'AdO')

# Le plugin des thèmes : son nom reste celui déjà installé, pour le remplacer. Son numéro change avec son contenu.
# Depuis GitHub il installe aussi cockpit ; dans un compte, chacun s'ajoute à part.
manifest = json.load(open('themes/.claude-plugin/plugin.json', encoding='utf-8'))
manifest.pop('dependencies')
with zipfile.ZipFile('dist/cockpit-5-themes.plugin', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('.claude-plugin/plugin.json', json.dumps(manifest, ensure_ascii=False, indent=2))
    for path, _ in themes + addons:
        with zipfile.ZipFile(path) as skill:
            for name in skill.namelist():
                if not name.endswith('/'):
                    z.writestr(f'skills/{name}', skill.read(name))

titles = {d['theme']: d.get('title') or d['theme'].capitalize() for _, d in themes}
version = json.load(open('.claude-plugin/plugin.json'))['version']
guide = f"""cockpit {version}

1. Plugin   cockpit.plugin : le programme. À installer en premier.
2. Thèmes   « Thm. Nom » : un décor. Chaque fichier est un skill à ajouter à ton compte claude.ai (page Plug-ins), sans l'ouvrir.
3. AddOns   « AdO. Nom » : une autre présentation d'un thème. Installe d'abord son thème.

Dans une nouvelle session Claude Code :
  /cockpit:theme                      voir les thèmes installés
  /cockpit:theme thermique            mettre un thème
  /cockpit:theme thermique bandes     mettre un thème avec un AddOn

Pour essayer sans installer : joins un de ces fichiers, ou ce ZIP entier, à un message
avec /cockpit:import. Il dure le temps de la session.
"""
with zipfile.ZipFile('dist/cockpit.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('cockpit/LISEZ-MOI.txt', guide)
    z.write('dist/cockpit.plugin', 'cockpit/1. Plugin/cockpit.plugin')
    for path, d in themes:
        place = 'Avec décor' if 'app' in d else 'Barre seule'
        z.write(path, f'cockpit/2. Thèmes/{place}/{os.path.basename(path)}')
    for path, d in addons:
        z.write(path, f'cockpit/3. AddOns/{titles[d["theme"]]}/{os.path.basename(path)}')
print(f'{len(themes)} thèmes, {len(addons)} AddOns')
PY
ls dist

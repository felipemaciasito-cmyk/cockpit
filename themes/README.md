# Les thèmes de cockpit

Ce dossier s'installe d'un coup, avec cockpit :

```
claude plugin install cockpit-5-themes --marketplace felipemaciasito-cmyk/cockpit
```

cockpit est le plugin ; **un thème est un skill** qu'il utilise. Chaque dossier de `skills/` est un thème ou un AddOn :

```
skills/cockpit-theme-thermique/  → « Thm. Thermique.zip »
├─ SKILL.md                      la description du skill, pour Claude
└─ cockpit-theme.json            le thème et son AddOn de base, pour cockpit

skills/cockpit-addon-bandes/     → « AdO. Bandes.zip »
├─ SKILL.md
└─ cockpit-addon.json            un AddOn, pour un thème installé à côté
```

cockpit lit ces fichiers dans chaque skill installé. Ils ne contiennent pas de code : les dessins y sont écrits en formules, que cockpit calcule. Un `cockpit-addon.json` a seulement `cockpit`, `theme` (le thème qu'il complète) et `addons` ; sans son thème, il attend. `scripts/build.sh` prépare dans `dist/` les fichiers `Thm. Nom.zip` et `AdO. Nom.zip`, et un ZIP qui les range.

Un AddOn garde le décor de son thème et le présente autrement. Un décor différent est un autre thème.

```json
{
  "cockpit": 1,
  "theme": "lave",
  "description": { "fr": "roche et magma", "en": "rock and magma" },
  "colors": { "accent": "#ff6a2b" },
  "band": { "full": "◆", "empty": "◇", "sep": "⟋", "model": "▲", "ramp": ["#7a1a10", "#ffc14d"] },
  "app": { "roles": {}, "grays": [], "style": {}, "sound": {} },
  "addons": {
    "basic": { "description": "…", "scene": {} },
    "calme": { "name": "Calme", "description": "…", "scene": {} }
  }
}
```

| Clé | Contenu |
| --- | --- |
| `cockpit` | Version du format : `1`. Obligatoire. |
| `theme` | Nom court, en minuscules. Si ce thème est déjà installé, ce fichier le complète : ses AddOns s'ajoutent. |
| `title` | Nom affiché, s'il diffère de `theme` (`Crépuscule`). |
| `colors` | Couleurs de la barre : `text`, `muted`, `sep`, `ok`, `warn`, `crit`, `accent`, `model`, `git`, `cost`, `time`, `cache` (cache chaud), `cold` (cache froid). |
| `band` | Jauge de la barre : case pleine, vide, partielles (`part`), dégradé (`ramp`), séparateur, glyphe du modèle. Avec `scene`, un dessin remplace la jauge dans les apps, à sa propre taille (`encens` : 112 × 24) ; le terminal garde les caractères, donc `full` et `empty` restent obligatoires. |
| `app` | Apparence de l'app : `roles` (`accent`, `danger`, `success`, `warning`, `pro`), `grays` (7 couleurs, de la surface la plus basse au texte discret), `style` et `sound` (attributs de `$.theme.set`), `mode` (`dark` ou `light`). |
| `addons` | Un AddOn par clé. `basic` est celui par défaut ; il s'affiche « *Thème* basic ». Chaque AddOn peut remplacer `colors`, `band` et `app`. |

**Un AddOn** a aussi : `name`, `description`, `preview` (petit dessin en caractères pour la question), `place` (`fond` ou `conversation`), `ground` (couleur unie du fond), `glass` (`blur`, `opacity` du panneau), `scene` et, pour `conversation`, `horizon` (ligne posée à la fin de chaque réponse).

## Une scène

`size` (largeur et hauteur), `align` (comme `preserveAspectRatio`), `let` (valeurs calculées une fois par image), `fn` (fonctions, comme `"crest(x)"`), `points` (points lumineux), `dithers` et `defs` (motifs), et `layers`, les calques dessinés dans l'ordre :

- **`svg`** : un morceau de SVG. Ce qui est entre accolades est une formule : `<circle r="{10+energy*5}"/>`. Avec `repeat`, il est répété, et `i` compte les tours. `if` et `let` s'évaluent à chaque tour.
- **`path` ou `line`** avec `repeat` : les tours forment un seul tracé, placé dans `svg` par `{path}`.
- **`text`** : des lettres en pixels (`x`, `y`, `px`, `right`, `led`, `scroll`, `show`), placées par `{path}`.
- **`gradient`** : un dégradé tramé (`x`, `y`, `w`, `h`, `colors`).
- **`shade`** : un champ de pixels (`cols`, `rows`, 60 000 cases au plus). La formule donne la valeur en `x`, `y`, de 0 à 1. Avec `ink`, une seule couleur tramée ; avec `colors`, une échelle de couleurs.

**Chiffres disponibles :** `t` (secondes), `energy` (0 au repos, 1 quand des lettres arrivent), `ctx` (contexte, 0 à 100), `five`, `seven` (limites, −1 si inconnues), `cache` (minutes), `working`, `tools`, `errors`, `err` (ms depuis la dernière erreur, −1 sinon), `calls` et `call(i)` (âge des derniers appels d'outils), `w`, `h`. `eased` est le contexte affiché : il glisse vers sa nouvelle valeur quand elle monte, et y saute quand elle baisse (compaction).

**Fonctions :** `sin cos tan exp sqrt abs floor ceil round fract pow hypot min max clamp mix if noise peaks`, `rand` et `rise(i)` (hors des champs) et `glow(points, x, y)` (dans un champ). `rise(i)` donne les secondes écoulées depuis que `eased` a franchi son i-ème dernier pour cent entier, 99 s'il n'y en a pas : c'est ce qui date la chute de la cendre d'`encens`. Opérateurs : `+ - * / % ^ < > <= >= == != && ||`.

# cockpit

Mod d'interface pour Claude Code qui remplace master-bar. Il ajoute :

- **une barre au-dessus de la saisie** : jauge du contexte, anneaux des limites 5 h et 7 j, état du cache, boutons **compact**, **transfert** et **prompt** ;
- **une ligne de détails** : modèle, coût estimé, durée, git, PR, outils et erreurs, dossier. Elle est derrière la petite flèche ▾ au début de la barre, et s'affiche au-dessus des jauges ;
- **une revue avant compaction** : tu choisis ce qui doit survivre, mot pour mot, à la compaction ;
- **des alertes** : rappel avant la compaction automatique, budget, limite proche, cache qui expire, fin de tâche.

```
✦ Opus 5.5 │ ~$3.47 ▁▂▃▅ │ ◷ 1h23 │ ⎇ feat/auth ↑2 ✚1 ?1 │ ⚒ 42 outils · 3 erreurs │ ▸ …/code/app
▴ Contexte █████▌░░░░ 55% ‖ ◑ 5 h 47% ‖ ◔ 7 j 34% ‖ chaud 41 min   [compact] [transfert] [prompt]
───────────────────────────────────────────────────────────────────────────────────────────────────────
❯ ta saisie
```

(Ici les détails sont ouverts : la flèche ▴ les masque.)

Testé avec Claude Code 2.1.353. Le mod utilise l'API des mods (hooks `ui.render`, `session.compact`, `command.run`…), qui peut changer d'une version à l'autre.

## Installation

Dans un terminal, cette commande installe cockpit, ses sept thèmes et leurs AddOns :

```
claude plugin install cockpit-5-themes --marketplace felipemaciasito-cmyk/cockpit
```

Ouvre ensuite une nouvelle session Claude Code et tape `/cockpit:theme` pour choisir un thème. Pour cockpit seul, sans thème, remplace `cockpit-5-themes` par `cockpit`.

On peut aussi le faire dans une session Claude Code : `/plugin install cockpit-5-themes --marketplace felipemaciasito-cmyk/cockpit`.

Pour mettre à jour :

```
claude plugin marketplace update cockpit
claude plugin update cockpit@cockpit
claude plugin update cockpit-5-themes@cockpit
```

Si master-bar est encore installé sur ta machine, retire-le pour ne pas avoir deux barres :

```
/plugin uninstall master-bar@context-bar
```

Pour vérifier l'installation, lance `/cockpit:doctor`.

## La barre du haut

| Élément | Ce qu'il montre |
| --- | --- |
| Contexte | Remplissage par rapport au **seuil de compaction automatique** (100 % = Claude Code va compacter). Orange à 50 %, rouge à 80 %. |
| 5 h, 7 j | Limites d'usage. Orange à 50 %, rouge à 85 %. Le compte à rebours avant la remise à zéro apparaît dès l'orange. |
| Cache | « chaud 41 min » en orange, puis « froid · 146k à relire » en bleu clair. |
| Compacter | Apparaît à partir de 70 % de contexte, caché pendant que Claude travaille. |
| prompt | Réécrit ton brouillon dans la zone de saisie (modèle opus par défaut) pour que tu le relises avant d'envoyer. |
| Brouillon | Apparaît après une réécriture et réaffiche ton texte d'origine. |

La barre a trois états : **complète**, **réduite** (une ligne) ou **masquée**. On passe de l'un à l'autre avec `/cockpit:bar`. Elle se réduit seule pendant que Claude travaille (`top.autoReduce`).

## Compaction

1. Le bouton **compact** (ou `/cockpit:compress`) ouvre une revue. cockpit repère les éléments longs de la conversation (tes longs messages, les longues réponses de Claude, les fichiers écrits) et les présente groupés par type (› tes messages, ✦ réponses de Claude, ▤ fichiers). Pour chacun, une action est déjà proposée : **garder** (mot pour mot), **dépôt** (écrit dans un fichier du dépôt) ou **résumer**. Un modèle (sonnet par défaut) affine cette proposition en arrière-plan. La touche Entrée sur « Compacter » suffit.
2. Les éléments gardés deviennent des **épingles** : elles sont réinjectées mot pour mot après **chaque** compaction, manuelle ou automatique, dans la limite de 24 000 caractères (`compact.pinMaxChars`). Gère-les avec `/cockpit:pins`.
3. Les éléments « dépôt » sont écrits dans `docs/cockpit/` du dépôt de la session et commités seuls (`git commit --only`). cockpit propose ensuite un `git push`, qui ne part qu'avec ta confirmation.
4. Après la compaction, Claude reçoit un rappel : épingles, notes écrites dans le dépôt, fichiers modifiés, dernières erreurs et tes dernières demandes.

Une notification te propose de compacter vers 75 % (`compact.remindAt`), avant que la compaction automatique ne survienne au milieu d'une tâche.

**Limite** : dans le résumé lui-même, « garder » n'est qu'une consigne donnée au modèle. C'est la réinjection des épingles qui garantit le mot pour mot.

## Prompts

- **prompt** (bouton) : la réécriture ne voit que ton brouillon. Ton texte d'origine s'affiche dans la conversation comme une note que **Claude ne lit pas** (réglage `prompt.preview`).
- **`/cockpit:prompt <brouillon>`** : Claude réécrit ton brouillon avec tout le contexte de la conversation, puis cockpit met le résultat dans la zone de saisie.
- **Garde-fou du cache froid** : si ton message va relire plus de 100 000 tokens sans cache, cockpit demande d'abord : « Envoyer quand même », « Compacter d'abord » ou « Annuler » (ton message reste alors dans la saisie).

## Transfert de conversation

Le bouton **transfert** (toujours dans la barre) et la commande `/cockpit:transfert` demandent à Claude de préparer un transfert vers une nouvelle conversation :

1. Claude rassemble l'objectif, l'état actuel, les décisions et leurs raisons, les fichiers, ce qui reste à faire et les pièges déjà rencontrés.
2. S'il y a un dépôt, il réécrit **un seul document, `TRANSFERT.md`** à la racine. Ce document décrit l'état actuel, et sa section « Historique des transferts » reçoit une ligne par transfert. Claude fait un commit, puis te demande avant de pousser.
3. Il vérifie les paramètres de la session (environnement, dépôt, branche, modèle, effort, mode de permissions) sans les deviner.
4. Il répond en quatre parties : ce qu'il a fait, les étapes à suivre, le prompt à envoyer (dans un bloc à copier) et les paramètres de la nouvelle conversation, chacun avec la raison du choix.
5. S'il peut créer une session cloud, il te propose de lancer la nouvelle conversation. Il ne la lance qu'après ton accord.

Cette demande passe par un tour du modèle : elle consomme ta limite d'utilisation comme un message normal.

## Commandes

| Commande | Rôle |
| --- | --- |
| `/cockpit:cmd` | Répertoire des commandes : choisis avec ↑ ↓, lance avec Entrée, quitte avec Échap. |
| `/cockpit:bar [full\|reduced\|hidden]` | Change l'état de la barre du haut (sans argument : état suivant). |
| `/cockpit:compress` | Ouvre la revue avant compaction. |
| `/cockpit:pins [remove N\|clear]` | Liste ou retire les épingles. |
| `/cockpit:prompt <brouillon>` | Réécriture du brouillon par Claude, avec le contexte. |
| `/cockpit:transfert` | Préparation du transfert de conversation (voir plus haut). |
| `/cockpit:draft` | Réaffiche ton brouillon d'origine et le remet dans la saisie si elle est vide. |
| `/cockpit:theme [nom] [AddOn]` | Affiche tous les thèmes dans la conversation : clique sur l'un d'eux, ou prends-le dans le menu **Thème** au-dessus de la liste (dans les apps), et il s'applique. Avec un nom, l'applique directement. |
| `/cockpit:import` | Importe pour cette session les thèmes et AddOns joints au message (`.zip`, `.skill` ou `.json`). |
| `/cockpit:ao [nom]` | Choisit un AddOn du thème actuel. |
| `/cockpit:settings [réglage valeur \| reset réglage]` | Affiche ou modifie un réglage. |
| `/cockpit:doctor` | Diagnostic : réglages, seuil de compaction, git, gh, épingles. |

Sauf `/cockpit:prompt` et `/cockpit:transfert`, ces commandes sont traitées par le mod sans tour du modèle : elles ne coûtent rien.

## Réglages

Fichier : `~/.claude/cockpit.json` (commentaires `//` acceptés). Le plus simple est de passer par `/cockpit:settings`, qui vérifie chaque valeur :

```
/cockpit:settings lang en
/cockpit:settings thresholds.context.warn 60
/cockpit:settings alerts.budgetUsd 10
/cockpit:settings reset thresholds.context.warn
```

| Réglage | Défaut | Rôle |
| --- | --- | --- |
| `lang` | `"fr"` | `"fr"` ou `"en"` : textes de la barre, des notifications et des commandes. |
| `theme` | `"auto"` | `auto` (couleurs de Claude Code) ou un thème installé (voir « Thèmes »). |
| `addon` | `"basic"` | L'AddOn du thème. |
| `look` | `true` | Les thèmes vivants changent aussi l'apparence de l'app (voir plus bas). `false` ne garde que la barre. |
| `variant` | `"fondu"` | Fond de `thermique` : `fondu`, `bandes` ou `organic`. |
| `icons` | `"auto"` | `unicode`, `nerd` ou `ascii` ; `auto` passe en ASCII si le terminal ne gère pas l'Unicode. |
| `top.state` | `"full"` | État de départ de la barre : `full`, `reduced`, `hidden`. |
| `top.autoReduce` | `true` | Réduit la barre pendant que Claude travaille. |
| (défilement) | — | Dans les apps, la barre et la ligne de détails défilent latéralement quand tout ne tient pas. |
| `top.numbersBelow` | `50` | Dans les apps, sous cette largeur (en colonnes), la barre ne garde que les chiffres. `/cockpit:doctor` affiche la largeur actuelle. |
| `thresholds.context` | `{ warn: 50, crit: 80 }` | Seuils de couleur du contexte, en %. |
| `thresholds.limits` | `{ warn: 50, crit: 85 }` | Seuils de couleur des limites 5 h et 7 j. |
| `compact.buttonAt` | `0` | % de contexte à partir duquel le bouton compact apparaît (`0` : toujours). |
| `compact.remindAt` | `75` | % de contexte du rappel de compaction. |
| `compact.review` | `"model"` | `model` (proposition affinée par un modèle), `local` (sans modèle) ou `off` (compacte tout de suite). |
| `compact.model` | `"sonnet"` | Modèle qui affine la revue. |
| `compact.pinMaxChars` | `24000` | Taille maximale des épingles réinjectées. |
| `compact.continuity` | `true` | Rappel des fichiers, erreurs et demandes après compaction. |
| `compact.repoDir` | `"docs/cockpit"` | Dossier des notes dans le dépôt. |
| `prompt.model` | `"opus"` | Modèle du bouton prompt. |
| `prompt.preview` | `true` | Affiche ton texte d'origine dans la conversation (non lu par Claude). |
| `guard.coldCacheTokens` | `100000` | Seuil du garde-fou du cache froid (`0` pour le couper). |
| `alerts.budgetUsd` | `5` | Notification à chaque tranche de N $ de coût estimé (`0` pour couper). |
| `alerts.limits` | `true` | Notification quand une limite passe au rouge, avec l'heure de remise à zéro. |
| `alerts.cacheExpiry` | `true` | Notification avant l'expiration du cache, si tu es en train d'écrire. |
| `alerts.cacheLeadMinutes` | `2` | Avance de cette notification, en minutes. |
| `alerts.taskMinSeconds` | `60` | Durée minimale d'une tâche pour signaler sa fin. |
| `alerts.taskToast` | `true` | Fin de tâche : notification. |
| `alerts.taskBeep` | `false` | Fin de tâche : bip. |
| `bottom.mode` | `"replace"` | `off` retire la flèche ▾ et les détails. Toute autre valeur les garde. |
| `bottom.segments` | `["model", "tools", "cost", "errors", "duration", "git", "pr", "cwd"]` (`tools` : plugins et connecteurs) | Segments de la ligne de détails (flèche ▾), dans l'ordre. Un clic sur le modèle déplie les autres au-dessus de lui (Opus, Sonnet, Haiku) pour en changer ; un clic sur « N plug. · N con. » ouvre la gestion des plugins et connecteurs ; un clic sur les erreurs ouvre leur liste. |

### Thèmes

Trois mots à ne pas confondre :

- **cockpit** est le plugin. Il n'y en a qu'un, et il ne contient aucun thème, sauf `auto`, qui suit les couleurs de Claude Code.
- **Un thème** est un fichier à part, que cockpit utilise. Il s'installe comme un skill : avec tous les autres par le plugin `cockpit-5-themes` (voir « Installation »), ou seul, par un fichier `Thm. Thermique.zip` à ajouter à son compte claude.ai. cockpit le trouve tout seul, et `/cockpit:theme` le montre dans la liste. Supprimer le skill retire le thème.
- **Un AddOn** est une déclinaison d'un thème : le même décor, présenté autrement. C'est aussi un skill à part, `AdO. Bandes.zip` ; il lui faut son thème. L'AddOn de base (« Thermique basic ») est dans le thème.

cockpit cherche les thèmes parmi les skills du compte, des plugins installés, de la machine (`~/.claude/skills`) et du projet (`.claude/skills`). Les sources des thèmes et des AddOns sont dans [`themes/skills/`](themes/skills/), et [leur format est décrit ici](themes/README.md).

### Thèmes vivants

Les sept thèmes changent aussi l'apparence des apps (ordinateur et mobile) : les couleurs de l'interface, une **scène animée** qui suit les chiffres de cockpit (en fond, ou dans la conversation pour `bayer`), la forme de tes messages (app ordinateur) et, pour cinq d'entre eux, quelques sons discrets (app ordinateur, après appui sur le haut-parleur ; `pluie` et `encens` sont silencieux). Dans le terminal, seule la barre change : jauge, séparateurs et glyphe du modèle.

| Thème | Barre | Scène |
| --- | --- | --- |
| `phosphore` | `▮▮▮▯▯` vert, `┊` | Radar et tracé d'électrocardiogramme : l'anneau se remplit avec le contexte, chaque appel d'outil allume un écho. Au pic, le tracé bat haut et les échos fourmillent. |
| `bayer` | `██▓░░` deux tons, `╎` | Fond noir uni : le décor est dans la conversation, tramé en 1 bit. Une lune sur la mer, au-dessus de la barre, grossit avec le contexte (pleine lune = compaction) ; au pic, les vagues se dressent comme un électrocardiogramme. Chaque réponse se termine par un horizon, avec la lune et le pourcentage du contexte à ce moment-là. Tes bulles se dissolvent en pixels. Barre réduite ou masquée : la lune et la mer disparaissent. |
| `crepuscule` | `▰▰▱▱` en dégradé, `╱` | Soleil rayé qui se couche à mesure que le contexte se remplit, sur une grille qui défile. Au pic, les barres d'un visualiseur audio jaillissent de l'horizon. |
| `thermique` | `▆▆▁▁` du violet au jaune, `┆` | Champ de chaleur tramé qui chauffe avec le contexte ; une erreur fait une tache brûlante. Au pic, des points chauds foisonnent (`basic`, `organic`) ou les bandes montent en pics (`bandes`). |
| `panneau` | `●●··` ambre, `╏` | Panneau à LED : le contexte en grand, les limites, le cache, les outils et les erreurs qui défilent, « EN COURS » quand Claude travaille. Au pic, un vumètre monte du bas. |
| `pluie` | `●●○○` bleu clair, `╎` | Vitre sous la pluie devant un ciel brumeux : la buée monte sur la vitre avec le contexte. Au pic, les gouttes glissent plus vite. |
| `encens` | Dans les apps, un bâton d'encens qui se consume ; dans le terminal, `╌╌●━━`, `╵` | Bâton d'encens au-dessus d'un plateau : il raccourcit avec le contexte, sa cendre tombe et s'accumule dans le plateau, et la fumée s'étale en haut de la fenêtre. Après une compaction, un nouveau bâton commence. |

`/cockpit:doctor` dit si une app dessine l'apparence (« apparence de l'app »). Revenir à un thème sans apparence (par exemple `auto`) rend à l'app son apparence d'origine.

**Les fonds réagissent aux lettres** (pour ta frappe : dans le terminal ; claude.ai dans un navigateur ne la transmet pas) **:** leur animation atteint un pic pendant que tu écris, quand tu envoies un message et pendant que Claude envoie son texte, puis retombe en deux secondes environ. Pendant que Claude prépare sa réponse, elle ne monte que légèrement. cockpit redessine le fond une fois par seconde au calme, deux fois pendant qu'`encens` brûle et quatre fois au pic, puis le laisse au repos après 10 minutes sans activité.

**AddOns :** un AddOn est une déclinaison d'un thème. Chaque thème a le sien par défaut, « *Thème* basic ». Quand un thème en a plusieurs, `/cockpit:theme <nom>` pose une question dans la conversation : ↑ et ↓ pour choisir, Entrée pour garder. `/cockpit:theme thermique bandes` choisit directement, et `/cockpit:ao bandes` change l'AddOn du thème actuel.

| AddOn de `thermique` | Fond |
| --- | --- |
| Thermique basic | Champ de chaleur entier, flouté derrière la conversation. |
| Bandes | La chaleur monte du bas de l'écran, à la hauteur du contexte. |
| Organic | Champ de chaleur entier, assombri, sans flou ni colonne. |

**Garder un thème dans les sessions cloud :** chaque nouvelle session cloud démarre sur une machine neuve, sans tes réglages. Ajoute la variable `COCKPIT_THEME` (par exemple `thermique`, ou `thermique bandes`) à ton environnement cloud : cockpit la lit quand aucun thème n'a été choisi dans la session.

### Essayer un thème ou un AddOn sans l'installer

1. Dans une conversation Claude Code, joins le fichier à ton message : `Thm. Thermique.zip`, `AdO. Bandes.zip`, ou `cockpit.zip` pour tout avoir d'un coup.
2. Écris `/cockpit:import`, puis envoie.

On peut aussi donner un chemin (`/cockpit:import /chemin/Thm. Thermique.zip`) ou coller le contenu d'un `.json` après la commande. Un AddOn a besoin de son thème, installé ou importé avant lui. Un thème ne peut pas lancer de code. S'il a un défaut, il est refusé et cockpit dit où est le problème.

Un import est rangé dans `~/.claude/cockpit/themes/`. Dans une session cloud, il disparaît avec la session : pour garder un thème ou un AddOn, il faut ajouter son fichier `.zip` à son compte.

## Limites connues

- **Coût** : c'est une estimation de Claude Code, pas une facture.
- **Seuil de compaction** : il vient d'une estimation locale de Claude Code. S'il est inconnu, la jauge se rapporte à la fenêtre entière (voir `/cockpit:doctor`).
- **Thèmes vivants** : dans un onglet de navigateur, les animations internes d'une scène restent figées ; cockpit redessine donc le fond image par image. Chaque image pèse 8 à 63 Ko selon le thème (`encens` est le plus lourd), soit jusqu'à environ 250 Ko/s au pic.
- **Icônes Nerd Font** : leurs points de code n'ont pas été vérifiés sur toutes les polices. L'Unicode est utilisé par défaut.
- **Langue** : les descriptions des commandes dans l'autocomplétion et les messages d'erreur des réglages restent en français.
- **PR** : il faut la CLI `gh`, connectée à GitHub.
- **Ligne sous la saisie** : cockpit n'y touche plus. Une `statusLine` déjà réglée reste affichée telle quelle.
- **Surfaces** : dans le terminal comme dans les apps, les détails sont derrière la petite flèche ▾, à gauche de « Contexte ». Un appui les affiche au-dessus des jauges (la flèche devient ▴), un autre les masque. Dans les apps, la barre tient sur une seule ligne : s'il manque de la place, la fin du texte des limites et du cache est coupée (« … »), et les boutons restent visibles. La barre du haut a été vérifiée dans l'app web en session réelle. La revue n'a été vérifiée qu'en tests.

## Développement

```
claude plugin validate .
claude plugin test .
```

Les tests (`tests/`) couvrent les calculs, les réglages, le rendu des deux barres, les commandes, le garde-fou, la revue et la compaction.

## Licence

[Elastic License 2.0](LICENSE).

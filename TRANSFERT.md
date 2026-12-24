# Transfert : état du projet cockpit

Dernière mise à jour : 24 décembre 2026.

## Objectif

**cockpit** est un plugin (mod d'interface) pour Claude Code. Il ajoute une barre au-dessus de la zone de saisie : jauges du contexte et des limites 5 h et 7 j, état du cache, boutons. S'y ajoutent une ligne de détails, une revue avant compaction, des alertes, la préparation d'un transfert de conversation et une gestion des plugins et connecteurs. Le dépôt est public : `felipemaciasito-cmyk/cockpit`, sous licence Elastic 2.0.

## Chantier en cours : 3 AddOns de plus par thème

**Demande de l'utilisateur (24 décembre 2026) :** chaque thème doit avoir 3 AddOns en plus de son classique (« basic »). Avant de coder, proposer un aperçu précis de chacun. Ils doivent être très agréables, pas trop chargés, pas fatigants à regarder longtemps, au point de ne pas avoir envie d'en changer. Des choses interactives sont possibles. « Sois créatif et ambitieux. »

**Où on en est :** 60 AddOns proposés (21 thèmes × 3, moins Porcelaine, Bandes et Organic qui existent déjà), avec une page d'essai privée : https://claude.ai/artifact/J2uXB3RaRsHmZCBgwNScWY. **Rien n'est codé dans cockpit** : ni AddOn dans `addons/`, ni changement du moteur. L'utilisateur est en train de donner son avis sur la page.

**Lire ses avis :** la page les enregistre dans sa base (vérifié, ils arrivent). Outil `mcp__claude-artifacts__db_list`, `slug` `89ef77bd-1cd6-4061-a587-2c228da97a55`, `collection` `choix`. Un document par AddOn (`<thème>--<id>`) : `v` vaut `oui` (garder), `revoir` (ajuster), `non` (écarter) ou vide, `n` est son commentaire. **À relire au début de la prochaine session** : il a pu en ajouter.

**Avis reçus au 24 décembre, 11 h 20 UTC (9 sur 60, aucun « garder ») :**

| AddOn | Avis | Commentaire |
|---|---|---|
| Blizzard : Première neige, Jour blanc, Refuge | écartés | « Je ne veux pas du thème « blizzard », je ne l'aime pas. Aucun Addon non plus » |
| Boréal : Murmure, Lac | écartés | « Laid » |
| Boréal : Aube | sans vote | « Laid. » |
| Braise : Étincelles | à ajuster | « Fais mieux. Beaucoup Plus réaliste. » |
| Braise : Terre cuite | écarté | |
| Bayer : Marée basse | écarté | |

**Ce que j'en tire (mon interprétation, à confirmer) :** le style des propositions, des formes plates et des dessins simples, ne lui plaît pas quand le sujet est naturel (feu, aurore, neige). Il veut plus réaliste : matière, lumière, profondeur, flou. Le calme seul ne suffit pas. Ne pas coder ni refaire les 60 d'un coup : régler d'abord le niveau de réalisme sur 2 ou 3 essais, dont Étincelles.

**Ce qui a été proposé :** pour chaque thème, à peu près un AddOn très calme, un d'une autre lumière (souvent clair) et un qui réagit au clic (21 cliquables). 38 fonds sombres, 22 clairs, 5 qui affichent les chiffres. La liste, les descriptions et les scènes sont dans `atelier/decors-1.mjs` et `atelier/decors-2.mjs`.

**Mesures (faites par `atelier/mesures.mjs`, pas une norme) :** pendant l'écriture, un nouveau décor change en moyenne de 0,06 entre deux images, contre 4,20 pour les 16 fonds animés actuels, environ 70 fois moins. Le contraste du texte principal dépasse 4,5 partout où du texte passe sur le décor.

**Clics :** l'événement `ui.pointer` donne les clics sur le fond nu dans les apps (pas dans le terminal, et jamais les simples déplacements). Vu dans la documentation des types, **pas essayé en vrai**. Il faudra ajouter au moteur (`hooks/lib/scene.ts`) les chiffres `clicks`, `click(i)` (âge en ms), `cx(i)`, `cy(i)` (0 à 1) et `done` (ms depuis la dernière réponse), déjà écrits dans la copie `atelier/scene.mjs` ; `diff` montre l'ajout, une dizaine de lignes. Sur téléphone, le fond est recadré : l'endroit du clic peut être décalé, à corriger.

**Pistes pour le réalisme (à essayer) :** `scene.ts` ne refuse pas les filtres SVG (`feTurbulence`, `feGaussianBlur`), et la documentation des mods en admet 512 par scène ; les champs `shade` vont jusqu'à 60 000 cases. Coût et affichage dans Safari **non vérifiés**. Pas d'image ni de `foreignObject` dans une scène. Un `Shader` n'était pas joué dans Safari (0.1.24).

## État actuel (version 0.6.1, branche `main` ; le chantier ci-dessus est sur `claude/jolly-goldberg-y3b3s1`)

### Barre du dessus (jauges et boutons)

- Une seule ligne : flèche ▾, « Contexte », la jauge et le % (rapporté au seuil de compaction automatique), puis ● 5 h, ● 7 j (avec ⟳ le temps avant remise à zéro dès l'orange) et le cache.
- Le cache s'écrit « chaud 41 min » en orange ou « froid » en bleu clair (rôles de thème `cache` et `cold`), sans le mot « cache ».
- Chaque info est séparée par « ‖ » avec le même espacement (`||` en ASCII).
- Boutons à droite : **compact** (toujours ; seuil réglable par `compact.buttonAt`, 0 = toujours), **transfert**, **prompt** (réécriture du brouillon), et Brouillon s'il en existe un. Compact est caché pendant que Claude travaille.
- Pendant que Claude travaille, la barre se réduit mais garde la flèche ▾.
- Barre étroite dans les apps : sous `top.numbersBelow` colonnes (50), elle ne garde que les chiffres (`▾ 32% ‖ 22% ‖ 26% ‖ 59 min`) ; une limite inconnue n'est pas affichée. Le seuil est une estimation : `/cockpit:doctor` affiche la largeur que l'app envoie (« barre (app) : N col. »).
- Dans les apps et le navigateur, la barre et la ligne de détails **défilent de droite à gauche** (`overflowX="scroll"`) quand tout ne tient pas. Le terminal ne défile pas : il coupe au bord.

### Ligne de détails (flèche ▾)

- Ordre : modèle ‖ plugins et connecteurs ‖ coût estimé ‖ erreurs ‖ durée ‖ git ‖ PR ‖ dossier. Un réglage resté sur l'ancien ordre par défaut passe automatiquement au nouveau.
- **Modèle :** un clic déplie au-dessus de lui les autres modèles (Opus, Sonnet, Haiku), écrits comme lui (✦ nom, gras) avec une couleur par famille ; un clic sur l'un ferme la liste et lance `/model <alias>` par `$.command.run`. Les noms affichés sont dans `MODELS` (`hooks/register.tsx`), à mettre à jour avec les modèles. Vérifié : les `/model` passent dans l'app.
- **« ⚒ N plug. · N con. » :** plugins activés et connecteurs connectés ; un clic ouvre la fenêtre « Plugins et connecteurs » (voir plus bas).
- **« N erreurs » :** un clic ouvre une fenêtre avec les derniers appels d'outils en échec (✘, outil, commande ou fichier). Les arguments d'un outil sont sur l'événement `tool.call` lui-même (`e.command`, `e.file_path`), pas dans `e.input`.
- **Durée (◷ 16h00) :** temps depuis le début de la session.
- Dans les apps, un bouton garde toujours sa marge : le séparateur retire son espace du côté d'un bouton.

### Fenêtre « Plugins et connecteurs » (0.1.20, affichage revu en 0.1.21)

- Chaque élément sur deux lignes : ● nom (et version) avec son bouton activer/désactiver, puis ses détails (outils ou commandes, appels dans la session, état).
- **Connecteurs :** tirés de `$.tool.list()` (outils `mcp__<serveur>__…`) et du hook `mcp.connect` (connectés, à autoriser, échoués). Un connecteur noté connecté dont les outils ont disparu (renommé) est retiré. « Désactiver » range la clé dans `$.store` (`connectors:disabled`) et le hook `mcp.connect` le retient **dès la session suivante** (impossible de déconnecter en cours de session). « Activer » le retire et appelle `$.mcp.connect` tout de suite. « À autoriser » se règle sur claude.ai.
- **Plugins :** `claude plugin list --json` (sinon les commandes de `$.command.list()`) ; le bouton lance `claude plugin enable|disable <id>`, effet à la prochaine session. cockpit n'a pas de bouton pour lui-même. Les plugins internes `cc-plugin-…` (marqués `@builtin` par la CLI) sont masqués.
- Appels comptés : outils `mcp__…` par connecteur, outil `Skill` (`plugin:skill`) par plugin.
- **Non vérifié en vrai :** que la CLI accepte de désactiver un plugin du compte (`…@synced`) ; l'apparence finale de la fenêtre en 0.1.21.

### Packs et AddOns (0.2.0, demande de l'utilisateur)

- **Un thème = un `.json`**, avec toutes ses déclinaisons, appelées **AddOns** (« AddO » et « AO » acceptés). AddOn par défaut : « *Thème* basic » (`basic`). `fondu` est devenu « Thermique basic ». Le réglage `variant` est devenu `addon` ; un ancien fichier est repris (`renamed`, `config.ts`). Seul `auto` reste dans le code. Format : `themes/README.md`.
- **Pas de code dans un thème :** le moteur des mods interdit `eval`. Les dessins sont des formules (`hooks/lib/formula.ts`) et des calques (`hooks/lib/scene.ts`) ; `hooks/lib/packs.ts` lit les packs. `looks.ts` n'existe plus.
- **Les champs de pixels sont compilés en WebAssembly** (`writeField`, `$.wasm.compile` dans `liveScene`, `actions.ts`) : le moteur des mods exécute le JavaScript 13 à 20 fois plus lentement que Node (mesuré), donc ne jamais juger une vitesse dans Node. Par image, au pic, dans ce moteur : Bayer environ 45 ms (55 avant), Thermique environ 22 à 28 ms (75 avant).
- Les 5 dessins ont été comparés à ceux de la 0.1.33, pixel par pixel, à trois moments : 0,6 % de pixels différents au plus.
- **Import (0.5.1) :** `/cockpit:import` (`importThemes`, `actions.ts`), prend un `.zip` (même un ZIP de ZIP), un `.skill` ou un `.json` : collé, par son chemin, le dernier nommé dans un message, ou le plus récent dans `~/.claude/uploads`, `/mnt/user-data/uploads` ou `~/uploads`. Les archives sont lues sans rien écrire sur le disque (`hooks/lib/unzip.ts`, le moteur n'a pas de décompression). Les thèmes passent avant les AddOns ; chacun est vérifié en le dessinant, puis écrit dans `~/.claude/cockpit/themes/` (`essai.json`, `essai.calme.json`). Il dure le temps de la session cloud : un plugin ne peut pas ajouter un skill au compte. Vérifié avec le vrai Claude Code en ligne de commande, ZIP entier compris. **Non vérifié :** où Safari dépose un fichier joint, et si une commande « / » part avec lui.
- **Vocabulaire (l'utilisateur m'a repris là-dessus, ne plus confondre) :** *cockpit* = le plugin, un seul. *Thème* = un fichier à part, installé **comme un skill**. *AddOn* = une déclinaison d'un thème : le même décor, présenté autrement ; un décor différent est un autre thème. Ne pas dire « pack » ni « plugin » pour un thème.
- **Thèmes hors de cockpit (0.4.0, choix 1A et 2A de l'utilisateur) :** cockpit ne garde que `auto`. Un thème est un skill avec un `cockpit-theme.json` à côté de son `SKILL.md` (`themes/<nom>/`). `installedThemes` (`actions.ts`) les cherche dans `~/.claude/skills/synced/*/` (compte claude.ai), `~/.claude/skills` et `.claude/skills` ; `/cockpit:theme` et `/cockpit:ao` les relisent à chaque appel. Depuis la 0.5.0, un AddOn est aussi un skill à part (`addons/<nom>/cockpit-addon.json`) ; sans son thème, il attend (`loneAddOns`). **Noms des fichiers voulus par l'utilisateur :** `Thm. Nom` pour un thème, `AdO. Nom` pour un AddOn, rangés dans un ZIP. Ce sont des `.zip` depuis la 0.5.3 : Safari sur iPad grise les `.skill` dans le sélecteur de fichiers. `scripts/build.sh` les écrit dans `dist/`. La 0.3.0, où chaque thème était un plugin, a été refusée. **Page « Plug-ins » de claude.ai :** un skill ajouté là arrive emballé dans un plugin, `~/.claude/plugins/synced/<compte>/<nom>/skills/<skill>/` (vu avec un autre skill de l'utilisateur) ; `installedThemes` y cherche aussi depuis la 0.5.3. **Non vérifié :** l'ajout d'un `Thm. Nom.zip` depuis Safari et son arrivée dans une nouvelle session. Chaque skill installé ajoute sa description (une phrase) au contexte de Claude.
- **Tests :** ils ne peuvent pas lire de `.json` ; `scripts/themes.sh` recopie ceux de `themes/` dans `tests/installed.ts` (lancé par `scripts/version.sh`).

### Thèmes vivants (0.1.23)

Les noms de fichiers et de fonctions de cette partie datent d'avant la 0.2.0 : `looks.ts` est remplacé par les packs.


- Cinq thèmes choisis par l'utilisateur : `phosphore`, `bayer`, `crepuscule`, `thermique`, `panneau` (dans `THEMES`, `hooks/lib/config.ts`). Chacun a une barre à lui (`band` : cases de jauge, dégradé `ramp`, séparateur, glyphe du modèle) et une apparence d'app (`look`).
- L'apparence est dans `hooks/lib/looks.ts` : couleurs de l'app (`makeColors`, fichier `make-colors.js` copié depuis la skill `plugin-authoring`, à recopier quand Claude Code change), scène SVG animée en CSS, style des messages, sons. `applyLook` (`actions.ts`) l'applique au chargement des réglages, essaie sans le son puis sans le style si l'app refuse, et efface l'apparence quand on revient à un thème sans apparence. Réglage `look` (`true` par défaut).
- La scène est dessinée par le hook `ui.render` sur `Backdrop` (`register.tsx`) avec les chiffres de `sceneData` (contexte, limites, cache, Claude au travail, derniers outils, dernière erreur). Elle est redessinée quand ces chiffres changent.
- Aperçus faits pendant le choix : https://claude.ai/artifact/5TFwHnABWmiWV22XSS8T3E (10 thèmes de barre) et https://claude.ai/artifact/LvynFcKU7bcJjAWpp5tGu2 (thèmes vivants).
- **Vérifié dans Safari (iPad, claude.ai) :** la scène s'affiche derrière la conversation. Safari s'annonce comme surface **`desktop`** (vu dans les événements de session), pas `mobile`. Le shader (0.1.24) n'y était pas joué. La documentation des mods dit qu'une scène animée reste figée sur une surface sans GPU, et range l'onglet de navigateur parmi elles.
- **Thermique (0.1.27) :** redessiné image par image sur toutes les surfaces. `syncSceneClock` (`register.tsx`) avance l'atome `sceneClock` chaque seconde (plus vite quand Claude travaille, pause après 10 min sans activité), et le hook `Backdrop` recalcule l'image (`heatField` et trame Bayer fine, `looks.ts`), environ 33 Ko. L'utilisateur veut l'aspect de l'aperçu animé de référence. En 0.1.25 et 0.1.26, Safari recevait encore l'image fixe : la condition visait à tort les surfaces autres que `desktop`. Shader supprimé (il reste dans l'historique git, commit 32ed0bf).
- **Énergie des fonds (0.1.30) :** toutes les scènes (`looks.ts`) sont des images fixes calculées pour un instant `t` et une énergie `energy` (0 à 1), sans animation CSS. `beat` (`register.tsx`, toutes les 250 ms) fait monter l'énergie à 1 quand des lettres arrivent (`prompt.edit`, ou `prompt.autocomplete` si l'app ne signale que ça ; `turn.step`, morceaux `text` de Claude), à 0,15 (`PREPARING`) quand Claude prépare, puis la laisse retomber. Une image par seconde au calme, quatre au pic : pas plus, pour ne jamais dépasser deux éclairs par seconde. `peaks` dessine les pics (visualiseur audio, électrocardiogramme). Demande de l'utilisateur, valable pour tous les thèmes et variantes.
- **Safari reçoit et remplace chaque image :** vérifié dans les événements de session (`ui_render` du fond chaque seconde, avec l'empreinte de l'image affichée qui change). **La frappe n'arrive pas depuis Safari** (vérifié le 22 décembre : aucun `ui_prompt_edit` ni `ui_prompt_autocomplete` pendant que l'utilisateur écrivait, et le fond est resté à une image par seconde) ; elle marche dans le terminal d'après les tests. La réponse de Claude, elle, fait bien réagir le fond (confirmé par l'utilisateur), à environ deux images par seconde reçues au pic. À la place, un pic à l'envoi d'un message (0.1.32, choix de l'utilisateur ; l'autre piste, un champ de saisie propre à cockpit, a été écartée). Safari ne répond pas à `ui_prompt_read` : `$.prompt.read` y donne sans doute un texte vide, donc le bouton **prompt** ne doit pas y marcher (à vérifier).
- **Variantes de Thermique (0.1.28) :** `fondu`, `bandes` (ex « Marée »), `organic` (ex « Voile uniforme »), choisies et nommées par l'utilisateur d'après https://claude.ai/artifact/XpR2k8peywtF1qoVZXK4bV. Réglage `variant`. `/cockpit:theme thermique` pose la question native de Claude (`$.ui.ask`), choix de l'utilisateur (0.1.29) : le fond change après Entrée, sans aperçu en direct. `$.ui.ask` ne prend que des noms (l'API refuse `$.tool.call` pour cet outil) : descriptions et dessins (`VARIANT_PREVIEWS`) sont ajoutés par le hook `ui.render` sur `AskUserQuestion`. La 0.1.28 passait par un panneau avec aperçu en direct : il s'ouvrait à droite dans Safari, refusé (« directement dans la conversation, comme dans un terminal »). **Non vérifié en vrai :** que Safari affiche les descriptions et les dessins.
- **Bayer dans la conversation (0.1.33, demande de l'utilisateur) :** fond noir uni (`ground`, `backdrop: { color }`) et plus de scène derrière. Trois éléments, en trame de Bayer 8×8 à un pixel par point (`looks.ts`) : `bayer`, la lune et la mer au-dessus de la barre (hook `AbovePrompt`, apps seulement, barre complète seulement, même horloge et même énergie que les fonds) ; `horizonSvg`, une ligne posée à la fin de chaque réponse (`placeHorizon`, `$.ui.place`, hook `ui.render` sur `Placed`), dont le contexte est écrit dans l'identifiant (`horizon-64-…`) : aucun état à garder ; `dissolvingBubble`, la bulle de l'utilisateur, dessin en neuf morceaux dans `style.UserMessage.fill`, accepté par le vrai moteur (`claude --plugin-dir . -p "/cockpit:doctor"` avec `COCKPIT_THEME=bayer` : cette commande montre les refus de `$.theme.set`, que les tests simulent). Safari applique bien `style` (bulle orange de Thermique vue sur une capture). **Non vérifié en vrai :** les trois éléments dans Safari, et un éventuel clignotement de l'image de la barre quand elle change.
- **Zone de saisie :** un plugin ne peut ni la masquer ni la remplacer. L'utilisateur garde la vraie zone, sans champ cockpit en plus (22 décembre).
- **Tester une nouvelle version :** toujours dans une session créée après « Save plugin ». Deux tests de l'utilisateur ont été faits dans une session restée sur l'ancienne version.
- **Thème gardé entre sessions :** une session cloud démarre sans `~/.claude/cockpit.json`, donc sur `auto`. cockpit lit la variable d'environnement `COCKPIT_THEME` quand aucun thème n'est choisi dans la session.
- **Non vérifié en vrai :** que Safari affiche bien chaque nouvelle image de Thermique ; l'app ordinateur et l'app iPhone ; les sons.

### Le reste

- **Compaction :** revue avant compaction groupée par type (› tes messages, ✦ réponses de Claude, ▤ fichiers), un choix court par ligne (garder, dépôt, résumer) ; épingles réinjectées après chaque compaction ; rappel de continuité. Vérifiée dans Safari (ancienne présentation).
- **prompt et `/cockpit:prompt` :** réécriture du brouillon ; le brouillon d'origine est noté sans être lu par Claude.
- **transfert et `/cockpit:transfert` :** la consigne est dans `hooks/lib/i18n.ts` (`transferPrompt`) et recopiée dans `commands/transfert.md`. Vérifié en vrai.
- **Alertes :** rappel avant la compaction automatique (75 %), budget (5 $), limite proche (85 %), cache qui expire, fin de tâche.
- **`/cockpit:doctor` :** version, réglages, surfaces, largeur de la barre dans l'app, seuil de compaction, git, gh, épingles.

### Installation et surfaces

- cockpit est enregistré dans le compte claude.ai (Plug-ins, « Mes téléversements ») et se charge tout seul dans chaque session cloud. L'environnement « Par défaut » n'a plus de script de démarrage.
- Pour publier une version dans le compte : envoyer l'archive `cockpit.plugin` à l'utilisateur, qui appuie sur **Save plugin** depuis **Safari** (l'app iPad n'a pas ce bouton), puis ouvre une nouvelle session.
- La barre s'affiche dans claude.ai (Safari, ordinateur, iPhone), l'app sur ordinateur et le terminal. **Pas dans l'app iPad** (« surfaces : — ») : non réglable depuis cockpit. Dans une conversation Claude classique (hors Code), seules les commandes existent.
- Hors session cloud (Codespace, terminal local) : `/plugin marketplace add felipemaciasito-cmyk/cockpit`, `/plugin install cockpit@cockpit`, puis `/reload-plugins`. Mise à jour : `/plugin marketplace update cockpit`, `/plugin update cockpit@cockpit`. Vérifié dans le Codespace de Swolty.

## Décisions prises (et pourquoi)

- **Une seule copie de cockpit, celle du compte claude.ai :** avec deux copies du même nom, la copie GitHub masquait celle du compte. Choix de l'utilisateur.
- **Seuils :** contexte orange 50 % et rouge 80 % ; limites orange 50 % et rouge 85 %. Choix de l'utilisateur.
- **Toujours voir le texte :** noms de boutons courts, mot « cache » retiré, chiffres seuls quand c'est étroit, puis défilement latéral. Choix de l'utilisateur (remplace l'ancienne règle « une ligne, quitte à couper »).
- **Ordre des détails avec le coût entre plugins/connecteurs et erreurs :** choix de l'utilisateur.
- **Choix du modèle déplié dans la barre, sans fenêtre :** demandé par l'utilisateur ; `/model` passe par `$.command.run` car `$.prompt.submit` refuse un texte qui commence par /.
- **Le montant affiché est l'estimation au prix de l'API :** l'utilisateur est au forfait Pro et ne paie pas ce montant.
- **`/cockpit:transfert` est un fichier de commande lu par Claude,** pas intercepté par le mod.

- **Noms des commandes (0.6.0, choix de l'utilisateur, en anglais sauf `transfert`) :** `theme`, `ao`, `import`, `bar`, `compress`, `pins`, `prompt`, `draft`, `transfert`, `settings`, `doctor`. Une commande, un seul nom : pas d'alias, les anciens noms n'existent plus. Descriptions et messages restent en français.
- **Thèmes et AddOns cachés du menu « / » (0.6.1) :** chaque `SKILL.md` porte `user-invocable: false`, sinon Claude Code ajoute une commande inutile par skill. Vérifié avec `claude -p` : le skill masqué n'est plus dans `slash_commands`. La 0.6.1 et les fichiers de thèmes 1.0.1 sont installés dans le compte de l'utilisateur (vus chargés le 24 décembre). À garder dans tout nouveau thème.

## Fichiers clés

- `hooks/register.tsx` : tous les hooks (barre `AbovePrompt`, ligne de détails, menu des modèles, fenêtres des erreurs et des plugins/connecteurs, `mcp.connect`, `tool.call`, commandes, compaction, alertes, diagnostic).
- `hooks/lib/actions.ts` : git et PR, compaction, épingles, réécriture, mesure de l'usage.
- `hooks/lib/core.ts` : fonctions pures (formats, `mcpKey`, `serverOfTool`, `prettyServer`, `parsePluginList`…).
- `hooks/lib/config.ts` : réglages par défaut, rôles de couleur, glyphes.
- `hooks/lib/packs.ts`, `scene.ts`, `formula.ts` : packs de thèmes, dessins, formules.
- `themes/*/` : les thèmes, chacun un skill ; `themes/README.md` décrit leur format.
- `hooks/lib/i18n.ts` : textes français et anglais.
- `hooks/lib/version.ts` et `scripts/version.sh` : numéro de version.
- `types/index.d.ts` : contrat d'état (`PluginState.cockpit`).
- `commands/*.md` : les commandes `/cockpit:*`.
- `tests/*.test.ts(x)` : 103 tests.
- `atelier/` : l'atelier des 60 AddOns proposés, hors du plugin (absent de `cockpit.plugin`). `base.mjs` (briques communes), `decors-1.mjs` (Abysses à Bulles) et `decors-2.mjs` (Circuit à Thermique), `scene.mjs` et `formula.mjs` (copies du moteur), `page/index.html` (la page d'essai), et les scripts ci-dessous.
- `README.md` : documentation en français.

## Commandes utiles

```bash
claude plugin test .
claude plugin validate .
scripts/version.sh X.Y.Z
scripts/build.sh   # après le commit : écrit cockpit.plugin et les thèmes dans dist/
```

Atelier des AddOns (vérifié depuis ce dossier) :

```bash
node atelier/page.mjs      # fabrique page/addons.json, page/stills.json et page/engine/
node atelier/mesures.mjs   # contraste, mouvement et poids, comparés aux fonds actuels (8 s)
node atelier/essai.mjs     # essaie la page en 1280, 720 et 390 px (15 s)
node atelier/revue.mjs     # capture les 60 en grand dans atelier/vues/ (30 s)
```

Mettre la page à jour : `mcp__claude-artifacts__publish_files` avec le même `slug`, la version en ligne (`get_artifact`) et les 5 fichiers de `atelier/page/`. Garder les identifiants des AddOns, sinon les avis déjà donnés sont perdus. Elle déclare la capacité `db`.

À chaque modification : tests et validation, `scripts/version.sh` (met le même numéro dans `plugin.json` et `hooks/lib/version.ts`), commit, push **avec l'accord de l'utilisateur**, puis `scripts/build.sh` et archives envoyées à l'utilisateur pour « Save plugin ». L'archive est ignorée par git.

La documentation de l'API des mods (types de chaque événement et élément) est écrite par la skill `plugin-authoring` dans `/tmp/claude-0/bundled-skills/<version>/<id>/plugin-authoring/types/claude-code.d.ts` : la charger, puis chercher le nom voulu (`'tool.call'`, `overflowX`, `Button`).

## Reste à faire (dans l'ordre)

1. Relire les avis de l'utilisateur sur la page (voir « Chantier en cours »).
2. Proposer 2 ou 3 essais nettement plus réalistes, dont Braise Étincelles, dans la page d'essai, et lui faire valider ce niveau avant de continuer.
3. Refaire dans ce style les AddOns à ajuster, remplacer les écartés (chaque thème doit finir avec 3 AddOns), en gardant le calme et la lisibilité.
4. Blizzard : il ne veut plus du thème. Lui demander confirmation, puis retirer `themes/blizzard/`, ses mentions dans le `README.md` et `tests/installed.ts` (`scripts/themes.sh`). Un thème en moins fait 3 AddOns de moins.
5. Boréal : les trois AddOns sont « laids ». Lui demander s'il garde le thème et veut d'autres idées.
6. Après son accord, coder les AddOns gardés : `addons/<nom>/` avec `SKILL.md` (dont `user-invocable: false`) et `cockpit-addon.json`, les clics dans le moteur (version 0.7.0), tests, `README.md`, archives.
7. Vérifier en vrai, plus tard : les thèmes dans l'app ordinateur et l'iPhone, la fenêtre « Plugins et connecteurs », la revue avant compaction groupée, `top.numbersBelow`, le nom du modèle après un changement.
8. Idée mise de côté : quand « surfaces : — », `/cockpit:doctor` pourrait expliquer que la barre ne s'affiche pas ici (app iPad).
9. Le seuil de compaction auto varie selon les sessions (367k, 784k, 967k pour 1M) : il vient de Claude Code, cause non identifiée.

## Pièges connus

- Tests : `test(name, async ($, on) => …)` ; `world()` crée déjà l'horloge (`clock.settle()` pour attendre un traitement lancé par un bouton).
- Validateur : les fonctions qui reçoivent `$` venant d'un autre fichier sont des déclarations `function` ; les atomes sont déclarés dans le fichier qui les lit ; ne jamais nommer une variable `on` (réservé) ; pas de fragments `<>…</>` dans un `Text` (refusé, utiliser un tableau).
- `ui.find` n'accepte pas de filtre `props` (avertissement TS) ; un test qui cherche un texte absent avec `findIndex` peut passer à vide.
- `$.prompt.submit` refuse un texte commençant par / : utiliser `$.command.run({ command, args })`.
- Dans les apps, un `Button` garde sa marge même `plain`.
- `/reload-plugins` n'existe pas en connexion distante (app, navigateur) : ouvrir une nouvelle session. Il marche dans un terminal ou un Codespace.
- Une session ouverte garde l'ancienne version du plugin ; avec plusieurs cartes `cockpit.plugin`, enregistrer la plus récente.
- Depuis une session cloud, `SavePlugin` refuse l'envoi direct : passer par le fichier `cockpit.plugin`.
- Le proxy GitHub refuse de modifier les réglages du dépôt : l'utilisateur le fait sur github.com.
- L'atelier utilise le Playwright de la session cloud ; ailleurs, donner son chemin dans la variable `PLAYWRIGHT`.
- Un fond doit rester sombre ou pâle derrière le texte : les traits fins qui passent sous les mots (fissures, pistes, courbes) gênent vite. Regarder les 60 en grand, pas seulement en vignette.
- Un hook d'environnement rappelle de pousser à chaque fin de tour : ne pousser qu'avec l'accord de l'utilisateur.

## Préférences de l'utilisateur

- Écrire en français, avec honnêteté et précision : signaler les incertitudes, ne jamais inventer de sources ni de chiffres.
- Pour les choix, proposer des QCM avec des aperçus et une recommandation.
- À chaque modification : tests, validation, version, commit ; pousser seulement avec son accord ; envoyer l'archive pour « Save plugin ».
- Guider pas à pas ; garder des manipulations simples et rapides.
- Éviter le jargon : il a demandé deux fois « je ne comprends pas de quoi tu parles ». Dire simplement ce qu'il verra et ce qu'il doit faire.
- Pour les décors : réaliste plutôt que dessiné, calme, lisible, peu chargé.

## Historique des transferts

- 20 décembre 2026 : premier transfert ; cockpit 0.1.9 terminé et poussé, il reste à vérifier en vrai Transférer, la flèche dans le terminal et la revue dans l'app.
- 20 décembre 2026 (2e session) : flèche ▾ et Transférer vérifiés dans l'app ; 0.1.10 (bonne version dans `/cockpit:doctor`, `scripts/version.sh`) ; cockpit enregistré dans le compte claude.ai, script de démarrage supprimé.
- 21 décembre 2026 : flèche ▾ vérifiée dans le terminal (Codespace) ; barre absente de l'app iPad (pas de surface d'affichage) ; installation dans un Codespace documentée.
- 21 décembre 2026 (transfert) : versions 0.1.11 à 0.1.22 (compact toujours visible, revue groupée, boutons courts, séparateurs ‖, chaud/froid colorés, ligne de détails cliquable, choix du modèle, fenêtre des plugins et connecteurs, chiffres seuls, défilement latéral), tout poussé ; reste à vérifier la 0.1.22 en vrai.
- 24 décembre 2026 : commandes renommées en anglais (0.6.0), commandes parasites cachées (0.6.1), tout poussé sur `main` ; 60 AddOns proposés dans une page d'essai, premiers avis reçus (plus de réalisme, Blizzard refusé), rien de codé.

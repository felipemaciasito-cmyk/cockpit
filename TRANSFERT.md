# Transfert : état du projet cockpit

Dernière mise à jour : 30 décembre 2026.

L'objectif et les décisions de l'utilisateur sont dans `.claude/CLAUDE.md`, lu à chaque démarrage.

## Objectif

**cockpit** est un plugin (mod d'interface) pour Claude Code. Il ajoute une barre au-dessus de la zone de saisie : jauges du contexte et des limites 5 h et 7 j, état du cache, boutons. S'y ajoutent une ligne de détails, une revue avant compaction, des alertes, la préparation d'un transfert de conversation et une gestion des plugins et connecteurs. Le dépôt est public : `felipemaciasito-cmyk/cockpit`, sous licence Elastic 2.0.

## État actuel (version 0.8.3)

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
- **Répertoire des commandes (0.7.0) :** `/cockpit:cmd` pose la question native de Claude (choix de l'utilisateur) : une famille, puis une commande, au clavier et sans clic. Une question tient 4 choix, donc 3 commandes par famille plus « ‹ Retour » (`cmdFamilies`, `i18n.ts`) : y ranger toute nouvelle commande. Un plugin n'entend pas les commandes qu'il lance lui-même : `runOwn` (`register.tsx`) exécute donc celles de cockpit directement ; `prompt` et `transfert`, qui sont des prompts pour Claude, partent par `$.command.run` une fois la commande finie. Essayé au clavier dans un vrai terminal ; pas encore vu dans Safari.
- **Liste des thèmes (0.8.2, choix de l'utilisateur) :** `/cockpit:theme` sans nom affiche tous les thèmes dans la conversation, avec un menu déroulant au-dessus et une ligne à cliquer par thème (`ui.render` sur `CommandOutput`, `pickTheme`, `register.tsx`). Un choix fait ici ne pose aucune question : l'AddOn en cours s'il s'agit du thème actuel, sinon « basic ». Le choix est confirmé par un message court, sans ajouter de ligne à la conversation. Dans un terminal, le menu déroulant n'est pas dessiné : à cet endroit, il n'y répond ni au clic ni aux touches (essayé), alors que les lignes se cliquent. Là où rien n'est dessiné, le texte de la liste s'affiche. L'utilisateur voulait d'abord choisir avec ↑ ↓ et Entrée. Essayé puis écarté : la question native de Claude (0.8.1), limitée à 4 choix, « un QCM » ; une commande `/theme-…` par thème. Impossible dans Safari : une liste qui écoute les touches (`Client` et `onKey`), car claude.ai n'en demande jamais le module dans une ligne de commande (aucun `ui_client_module` dans les événements de session, 30 décembre). Non vérifié : le menu déroulant dans Safari, au clic comme aux flèches (les lignes à cliquer, elles, y marchent).
- **Import (0.5.1) :** `/cockpit:import` (`importThemes`, `actions.ts`), prend un `.zip` (même un ZIP de ZIP), un `.skill` ou un `.json` : collé, par son chemin, le dernier nommé dans un message, ou le plus récent dans `~/.claude/uploads`, `/mnt/user-data/uploads` ou `~/uploads`. Les archives sont lues sans rien écrire sur le disque (`hooks/lib/unzip.ts`, le moteur n'a pas de décompression). Les thèmes passent avant les AddOns ; chacun est vérifié en le dessinant, puis écrit dans `~/.claude/cockpit/themes/` (`essai.json`, `essai.calme.json`). Il dure le temps de la session cloud : un plugin ne peut pas ajouter un skill au compte. Vérifié avec le vrai Claude Code en ligne de commande, ZIP entier compris. **Non vérifié :** où Safari dépose un fichier joint, et si une commande « / » part avec lui.
- **Vocabulaire (l'utilisateur m'a repris là-dessus, ne plus confondre) :** *cockpit* = le plugin, un seul. *Thème* = un fichier à part, installé **comme un skill**. *AddOn* = une déclinaison d'un thème : le même décor, présenté autrement ; un décor différent est un autre thème. Ne pas dire « pack » ni « plugin » pour un thème.
- **Thèmes hors de cockpit (0.4.0, choix 1A et 2A de l'utilisateur) :** cockpit ne garde que `auto`. Un thème est un skill avec un `cockpit-theme.json` à côté de son `SKILL.md` (`themes/skills/cockpit-theme-<nom>/`). `installedThemes` (`actions.ts`) les cherche dans `~/.claude/skills/synced/*/` (compte claude.ai), `~/.claude/skills` et `.claude/skills` ; `/cockpit:theme` et `/cockpit:ao` les relisent à chaque appel. Depuis la 0.5.0, un AddOn est aussi un skill à part (`themes/skills/cockpit-addon-<nom>/cockpit-addon.json`) ; sans son thème, il attend (`loneAddOns`). **Noms des fichiers voulus par l'utilisateur :** `Thm. Nom` pour un thème, `AdO. Nom` pour un AddOn, rangés dans un ZIP. Ce sont des `.zip` depuis la 0.5.3 : Safari sur iPad grise les `.skill` dans le sélecteur de fichiers. `scripts/build.sh` les écrit dans `dist/`. La 0.3.0, où chaque thème était un plugin, a été refusée. **Page « Plug-ins » de claude.ai :** un skill ajouté là arrive emballé dans un plugin, `~/.claude/plugins/synced/<compte>/<nom>/skills/<skill>/` (vu avec un autre skill de l'utilisateur) ; `installedThemes` y cherche aussi depuis la 0.5.3. **Non vérifié :** l'ajout d'un `Thm. Nom.zip` depuis Safari et son arrivée dans une nouvelle session. Chaque skill installé ajoute sa description (une phrase) au contexte de Claude.
- **Tests :** ils ne peuvent pas lire de `.json` ; `scripts/themes.sh` recopie ceux de `themes/skills/` dans `tests/installed.ts` (lancé par `scripts/version.sh`).

### Pluie et Encens (0.8.0, demande de l'utilisateur)

- **Encens :** le fond et la jauge de la barre montrent le même bâton, qui brûle avec le contexte. Règle voulue par l'utilisateur : la braise recule et mange le bâton, la cendre reste en place, casse tous les 4 % et tombe dans le plateau. Elle ne « pousse » jamais, et rien ne tombe si le contexte n'avance pas.
- **Ce que cockpit a gagné pour ça :** `eased` et `rise(i)` dans les formules (`scene.ts`), le contexte affiché qui glisse (`easeTo` et `beat`, `register.tsx`, seulement pour un thème qui lit ces valeurs), et `band.scene`, une jauge dessinée par le thème dans les apps. Si ce dessin échoue, la jauge ordinaire revient et `/cockpit:doctor` dit pourquoi.
- **Poids et vitesse, dans le moteur des mods :** Encens environ 43 à 63 Ko et 40 à 50 ms par image (comme Bayer), Pluie environ 41 Ko et 2 ms. Limite de l'app : 131 072 caractères.
- Le plateau d'Encens vient d'un rendu 3D converti en tracés : les retoucher à la main dans le `.json` n'est pas réaliste, mieux vaut refaire un rendu.
- Pendant que Claude travaille, la barre se réduit (`top.autoReduce`) : la jauge en bâton disparaît, celui du fond continue.
- **Non vérifié en vrai :** la fluidité et la lisibilité dans l'app et dans Safari.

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
- **Depuis GitHub (0.8.3) :** `claude plugin install cockpit-5-themes --marketplace felipemaciasito-cmyk/cockpit` installe les thèmes et cockpit (`dependencies` dans `themes/.claude-plugin/plugin.json` ; `build.sh` retire cette ligne pour le compte claude.ai). cockpit trouve ces thèmes par `~/.claude/plugins/installed_plugins.json` (`installPaths`, `actions.ts`). Essayé sous Linux dans un HOME neuf, avec un dépôt local à la place de GitHub ; pas essayé sur un Mac. L'installation suit la branche `main` : une version poussée ailleurs n'arrive pas chez les autres.
- Hors session cloud, ancienne méthode (cockpit seul) : `/plugin marketplace add felipemaciasito-cmyk/cockpit`, `/plugin install cockpit@cockpit`, puis `/reload-plugins`. Mise à jour : `/plugin marketplace update cockpit`, `/plugin update cockpit@cockpit`. Vérifié dans le Codespace de Swolty.

## Décisions prises (et pourquoi)

- **Une seule copie de cockpit, celle du compte claude.ai :** avec deux copies du même nom, la copie GitHub masquait celle du compte. Choix de l'utilisateur.
- **Seuils :** contexte orange 50 % et rouge 80 % ; limites orange 50 % et rouge 85 %. Choix de l'utilisateur.
- **Toujours voir le texte :** noms de boutons courts, mot « cache » retiré, chiffres seuls quand c'est étroit, puis défilement latéral. Choix de l'utilisateur (remplace l'ancienne règle « une ligne, quitte à couper »).
- **Ordre des détails avec le coût entre plugins/connecteurs et erreurs :** choix de l'utilisateur.
- **Choix du modèle déplié dans la barre, sans fenêtre :** demandé par l'utilisateur ; `/model` passe par `$.command.run` car `$.prompt.submit` refuse un texte qui commence par /.
- **Le montant affiché est l'estimation au prix de l'API :** l'utilisateur est au forfait Pro et ne paie pas ce montant.
- **`/cockpit:transfert` est un fichier de commande lu par Claude,** pas intercepté par le mod.

- **Noms des commandes (0.6.0, choix de l'utilisateur, en anglais sauf `transfert`) :** `theme`, `ao`, `import`, `bar`, `compress`, `pins`, `prompt`, `draft`, `transfert`, `settings`, `doctor`. Une commande, un seul nom : pas d'alias, les anciens noms n'existent plus. Descriptions et messages restent en français.
- **Thèmes et AddOns cachés du menu « / » (0.6.1) :** chaque `SKILL.md` porte `user-invocable: false`, sinon Claude Code ajoute une commande inutile par skill. Vérifié avec `claude -p` : le skill masqué n'est plus dans `slash_commands`. À garder dans tout nouveau thème.

- **Cinq thèmes gardés sur 21 (0.7.1 et 0.7.2, 26 décembre, demande de l'utilisateur), sept depuis la 0.8.0 avec `pluie` et `encens` :** `phosphore`, `bayer`, `crepuscule`, `panneau`, `thermique` (AddOns Bandes et Organic). Les 16 autres et l'AddOn Porcelaine sont retirés ; ils restent dans l'historique git (commit `1e9afab`). cockpit accepte toujours un thème importé sans décor (« barre seule »). Un thème déjà installé dans un compte claude.ai y reste tant qu'on ne le supprime pas là-bas.
- **Rangement dans le compte claude.ai (26 décembre) :** deux plugins, `cockpit` (le programme) et `cockpit-5-themes` (les thèmes et leurs AddOns, chacun un skill ; `scripts/build.sh` l'écrit, son numéro de version est dans ce script). Les futurs AddOns vont dans le second.

## Fichiers clés

- `hooks/register.tsx` : tous les hooks (barre `AbovePrompt`, ligne de détails, menu des modèles, fenêtres des erreurs et des plugins/connecteurs, `mcp.connect`, `tool.call`, commandes, compaction, alertes, diagnostic).
- `hooks/lib/actions.ts` : git et PR, compaction, épingles, réécriture, mesure de l'usage.
- `hooks/lib/core.ts` : fonctions pures (formats, `mcpKey`, `serverOfTool`, `prettyServer`, `parsePluginList`…).
- `hooks/lib/config.ts` : réglages par défaut, rôles de couleur, glyphes.
- `hooks/lib/packs.ts`, `scene.ts`, `formula.ts` : packs de thèmes, dessins, formules.
- `themes/` : le plugin `cockpit-5-themes` (`.claude-plugin/plugin.json`, son numéro de version est là) ; `themes/skills/` : les thèmes et les AddOns, chacun un skill ; `themes/README.md` décrit leur format.
- `hooks/lib/i18n.ts` : textes français et anglais.
- `hooks/lib/version.ts` et `scripts/version.sh` : numéro de version.
- `types/index.d.ts` : contrat d'état (`PluginState.cockpit`).
- `commands/*.md` : les commandes `/cockpit:*`.
- `tests/*.test.ts(x)` : 109 tests.
- `README.md` : documentation en français.

## Commandes utiles

```bash
claude plugin test .
claude plugin validate .
scripts/version.sh X.Y.Z
scripts/build.sh   # après le commit : écrit cockpit.plugin, cockpit-5-themes.plugin et les .zip dans dist/
```

À chaque modification : tests et validation, `scripts/version.sh` (met le même numéro dans `plugin.json` et `hooks/lib/version.ts`), commit, push **avec l'accord de l'utilisateur**, puis `scripts/build.sh` et archives envoyées à l'utilisateur pour « Save plugin ». L'archive est ignorée par git.

La documentation de l'API des mods (types de chaque événement et élément) est écrite par la skill `plugin-authoring` dans `/tmp/claude-0/bundled-skills/<version>/<id>/plugin-authoring/types/claude-code.d.ts` : la charger, puis chercher le nom voulu (`'tool.call'`, `overflowX`, `Button`).

## Reste à faire (dans l'ordre)

0. Vérifier en vrai les thèmes vivants de la 0.1.27 (`/cockpit:theme crepuscule`, etc.) dans l'app ordinateur, l'iPhone et Safari, avec `/cockpit:doctor` (ligne « apparence de l'app »).
1. Vérifier en vrai la 0.1.22 : glissement latéral de la barre sur iPhone (« prompt » visible ?), fenêtre « Plugins et connecteurs » (affichage, désactivation d'un plugin `@synced`), séparateurs autour des boutons.
2. Ajuster `top.numbersBelow` avec les largeurs données par `/cockpit:doctor` (panneau ouvert et fermé), si la bascule en chiffres seuls tombe mal.
3. Vérifier que le nom du modèle se met à jour dans la barre après un changement (une capture montrait encore « Opus 5.5 » juste après `/model sonnet`).
4. Revoir dans l'app la présentation groupée de la revue avant compaction.
5. Idée mise de côté : quand « surfaces : — », `/cockpit:doctor` pourrait expliquer que la barre ne s'affiche pas ici (app iPad).
6. Le seuil de compaction auto varie selon les sessions (367k, 784k, 967k pour 1M) : il vient de Claude Code, cause non identifiée.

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
- Un hook d'environnement rappelle de pousser à chaque fin de tour : ne pousser qu'avec l'accord de l'utilisateur.

## Préférences de l'utilisateur

- Écrire en français, avec honnêteté et précision : signaler les incertitudes, ne jamais inventer de sources ni de chiffres.
- Pour les choix, proposer des QCM avec des aperçus et une recommandation.
- À chaque modification : tests, validation, version, commit ; pousser seulement avec son accord ; envoyer l'archive pour « Save plugin ».
- Guider pas à pas ; garder des manipulations simples et rapides.

## Historique des transferts

- 20 décembre 2026 : premier transfert ; cockpit 0.1.9 terminé et poussé, il reste à vérifier en vrai Transférer, la flèche dans le terminal et la revue dans l'app.
- 20 décembre 2026 (2e session) : flèche ▾ et Transférer vérifiés dans l'app ; 0.1.10 (bonne version dans `/cockpit:doctor`, `scripts/version.sh`) ; cockpit enregistré dans le compte claude.ai, script de démarrage supprimé.
- 21 décembre 2026 : flèche ▾ vérifiée dans le terminal (Codespace) ; barre absente de l'app iPad (pas de surface d'affichage) ; installation dans un Codespace documentée.
- 21 décembre 2026 (transfert) : versions 0.1.11 à 0.1.22 (compact toujours visible, revue groupée, boutons courts, séparateurs ‖, chaud/froid colorés, ligne de détails cliquable, choix du modèle, fenêtre des plugins et connecteurs, chiffres seuls, défilement latéral), tout poussé ; reste à vérifier la 0.1.22 en vrai.
- 26 décembre 2026 : 0.7.1 et 0.7.2, cinq thèmes gardés sur 21 ; objectif et décisions écrits dans `.claude/CLAUDE.md`.
- 30 décembre 2026 : 0.8.0, thèmes Pluie et Encens d'après des aperçus validés par l'utilisateur ; Komorebi, Vinyle et Piscine écartés.
- 30 décembre 2026 : 0.8.1, `/cockpit:theme` se choisit au clavier (demande de l’utilisateur).
- 30 décembre 2026 : 0.8.2, `/cockpit:theme` montre toute la liste dans la conversation, avec un menu déroulant, à la place de la question de la 0.8.1 (choix de l’utilisateur). La branche `claude/message-theme-non-affiche` contient une autre 0.8.1, faite dans une autre session, pas encore réunie avec celle-ci.
- 30 décembre 2026 : 0.8.3, les thèmes s'installent aussi depuis GitHub, avec cockpit, en une commande. Les sources passent de `themes/<nom>/` et `addons/<nom>/` à `themes/skills/`.

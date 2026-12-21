# Transfert : état du projet cockpit

Dernière mise à jour : 20 décembre 2026.

## Objectif

**cockpit** est un plugin (mod d'interface) pour Claude Code qui remplace l'ancien plugin master-bar. Il ajoute une barre au-dessus de la zone de saisie : jauges du contexte et des limites 5 h et 7 j, état du cache, boutons. S'y ajoutent une revue avant compaction, des alertes et une préparation de transfert de conversation. Le dépôt est public : `felipemaciasito-cmyk/cockpit`, sous licence Elastic 2.0.

## État actuel (version 0.1.10, branche `main`, tout est poussé)

- **Barre du haut, sur une seule ligne :**
  - flèche ▾ (détails), puis « Contexte », la jauge et le % (le % est rapporté au seuil de compaction automatique) ;
  - ensuite les limites ● 5 h et ● 7 j (avec ⟳ le temps avant remise à zéro dès l'orange), puis le cache (« chaud 41 min » en orange ou « froid » en bleu clair, sans le mot « cache » depuis la 0.1.14) ; depuis la 0.1.15, chaque info est séparée par « ‖ » avec le même espacement ;
  - boutons à droite, nommés court depuis la 0.1.13 pour laisser la place aux infos : **compact** (toujours, depuis la 0.1.11 ; réglable avec `compact.buttonAt`), **transfert** (toujours), **prompt** (réécriture, toujours) et Brouillon (si un brouillon existe).
  - pendant que Claude travaille, la barre se réduit mais garde la flèche ▾ (depuis la 0.1.13) : les détails restent consultables.
  - Dans les apps, la jauge est une barre dessinée. Si la place manque, le texte des limites et du cache est coupé avec « … ».
- **Défilement latéral (0.1.22) :** dans les apps et le navigateur, la barre et la ligne de détails défilent de droite à gauche (`overflowX="scroll"`) quand tout ne tient pas : rien n'est coupé, un glissement montre la suite. Le terminal ne défile pas : il coupe au bord.
- **Barre étroite dans les apps (0.1.17) :** sous `top.numbersBelow` colonnes (50 par défaut depuis la 0.1.21, 80 avant : trop haut, la barre passait en chiffres seuls avec un panneau ouvert), la barre ne garde que les chiffres (`▾ 32% ‖ 22% ‖ 26% ‖ 59 min`) et les boutons. Le seuil est une estimation : `/cockpit:doctor` affiche la largeur reçue de l'app pour l'ajuster.
- **Flèche ▾ :** affiche au-dessus des jauges la ligne de détails : modèle ‖ outils ‖ coût estimé ‖ erreurs ‖ durée ‖ git ‖ PR ‖ dossier (ordre et séparateurs ‖ depuis la 0.1.16). Un clic sur le nom du modèle (0.1.18, refait en 0.1.19) déplie au-dessus de lui les autres modèles (Opus, Sonnet, Haiku), écrits comme lui (✦ nom, gras) avec une couleur par famille ; un clic sur l'un d'eux ferme la liste et lance `/model <alias>` via `$.command.run`. Les noms et versions affichés sont dans `MODELS` (`hooks/register.tsx`), à mettre à jour avec les modèles (un texte commençant par / est refusé dans `$.prompt.submit`). Un clic sur « N erreurs » ouvre une petite fenêtre avec les derniers appels en échec (✘, outil, commande ou fichier).
- **Plugins et connecteurs (0.1.20) :** le segment `tools` affiche « ⚒ N plug. · N con. » (plugins activés, connecteurs connectés) ; un clic ouvre une fenêtre qui les liste avec leur état, leurs outils ou commandes, le nombre d'appels dans la session et un bouton activer/désactiver.
  - Connecteurs : liste tirée de `$.tool.list()` (outils `mcp__<serveur>__…`) et du hook `mcp.connect` (connectés, à autoriser, échoués). « Désactiver » range la clé dans `$.store` (`connectors:disabled`) : le hook `mcp.connect` le retient dès la session suivante (impossible de déconnecter en cours de session). « Activer » le retire de la liste et appelle `$.mcp.connect` tout de suite. Un connecteur « à autoriser » se règle sur claude.ai.
  - Plugins : `claude plugin list --json` (sinon les commandes de `$.command.list()`) ; le bouton lance `claude plugin enable|disable <id>`, effet à la prochaine session. cockpit n'a pas de bouton pour lui-même ; les plugins internes de Claude Code (`cc-plugin-…`) sont masqués. Chaque ligne tient sur deux lignes (nom et bouton, puis détails). Un connecteur noté connecté dont les outils ont disparu (renommé) est retiré du compte. Non vérifié en vrai : que la CLI accepte de désactiver un plugin du compte (`…@synced`).
  - Appels comptés : outils `mcp__…` par connecteur, outil `Skill` (`plugin:skill`) par plugin. C'est une petite flèche sans contour, en petit texte, qui devient ▴ une fois ouverte. Elle existe dans le terminal et dans les apps. cockpit ne dessine plus rien sous la saisie.
- **Compaction :** revue avant compaction, groupée par type (› tes messages, ✦ réponses de Claude, ▤ fichiers), avec un choix court par ligne (garder, dépôt, résumer), épingles réinjectées après chaque compaction, rappel de continuité.
- **prompt (bouton) et `/cockpit:prompt` :** réécriture du brouillon. Le brouillon d'origine est noté dans la conversation sans être lu par Claude.
- **transfert (bouton) et `/cockpit:transfert` :** la consigne de transfert est dans `hooks/lib/i18n.ts` (`transferPrompt`) et recopiée dans `commands/transfert.md`.
- **Alertes :** rappel avant la compaction automatique (75 %), budget (5 $ par défaut), limite proche (85 %), cache qui expire, fin de tâche.
- **Installation :** cockpit est enregistré dans le compte claude.ai de l'utilisateur (Plug-ins, « Mes téléversements ») et se charge tout seul à chaque session. Le script de démarrage de l'environnement « Par défaut » a été supprimé, et la commande `/cockpit-install` avec lui.
- **Où la barre s'affiche :** claude.ai dans un navigateur (Safari), l'app sur ordinateur et le terminal. **Pas dans l'app iPad** : le mod y tourne (`/cockpit:doctor` répond), mais l'app ne connecte aucune surface d'affichage (« surfaces : — »), donc elle ne demande jamais la barre. Ce n'est pas réglable depuis cockpit. Dans une conversation Claude classique (hors Code), seul le texte des commandes existe.
- **Hors des sessions cloud (ex. GitHub Codespace, terminal local) :** la copie du compte n'arrive pas. Installer depuis GitHub : `/plugin marketplace add felipemaciasito-cmyk/cockpit`, `/plugin install cockpit@cockpit`, puis `/reload-plugins` ou relancer `claude`. Pour un dépôt, on peut le rendre automatique avec un `.claude/settings.json` (`extraKnownMarketplaces` et `enabledPlugins`). Vérifié dans le Codespace du projet Swolty : barre et flèche fonctionnent.
- **`/cockpit:doctor` affiche la bonne version** depuis la 0.1.10 (avant, il affichait toujours 0.1.0).

## Décisions prises (et pourquoi)

- **Une seule copie de cockpit, celle du compte claude.ai.** Avec deux copies du même nom, la copie locale (GitHub) masque celle du compte (`cockpit@synced`), et la barre a disparu pendant le changement. Choix de l'utilisateur : garder la copie du compte.

- **Seuils :** contexte orange à 50 % et rouge à 80 % ; limites 5 h et 7 j orange à 50 % et rouge à 85 %. Choix de l'utilisateur.
- **« 205k/367k » retiré :** il disait la même chose que le pourcentage. Choix de l'utilisateur.
- **Une seule ligne dans les apps,** quitte à couper le texte : les boutons restent toujours entiers. Choix de l'utilisateur.
- **Détails derrière une flèche ▾ à gauche de « Contexte »,** dans les apps comme dans le terminal. Choix de l'utilisateur, après plusieurs essais de taille.
- **La règle « pas assez de place » ne vaut que dans le terminal.** Dans les apps, la police est proportionnelle et compter des caractères n'a pas de sens : la barre restait toujours réduite.
- **`/cockpit:transfert` est un fichier de commande lu par Claude,** pas intercepté par le mod. Depuis un hook `command.run`, un `prompt.submit` attendrait le tour que le hook tient.
- **Le montant affiché est l'estimation `/cost` au prix de l'API.** L'utilisateur est sur le forfait Pro et ne paie pas ce montant. L'alerte de budget est gardée telle quelle.
- **Le hook `tool.call` ne fait qu'observer :** il compte les outils et les erreurs et rafraîchit git. L'avertissement de Claude Code à l'installation est générique.

## Fichiers clés

- `hooks/register.tsx` : tous les hooks (barre `AbovePrompt`, détails, `StatusLine` laissée au moteur, commandes, compaction, alertes, diagnostic).
- `hooks/lib/actions.ts` : git et PR, compaction, épingles, réécriture, mesure de l'usage.
- `hooks/lib/core.ts`, `hooks/lib/config.ts`, `hooks/lib/i18n.ts` : fonctions pures, réglages, textes en français et en anglais.
- `types/index.d.ts` : contrat d'état (`PluginState.cockpit`, dont `detailsOpen`).
- `hooks/lib/version.ts` : le numéro de version affiché, tenu à jour par `scripts/version.sh`.
- `commands/*.md` : les commandes `/cockpit:*`.
- `tests/*.test.ts(x)` : 51 tests.
- `README.md` : documentation en français.

## Commandes utiles

```bash
claude plugin validate .
claude plugin test .
```

Pour vérifier les types, utiliser un `tsconfig` hors du dépôt qui inclut `.claude-plugin/types` (ce dossier apparaît quand le mod est chargé) et `hooks/`.

Pour développer avec rechargement à chaud : `claude --plugin-dir <dossier du mod>`. Dans la session précédente, le mod vivait dans `~/.claude/dev-mods/<id>/cockpit`, puis était recopié dans le dépôt avant chaque commit.

Pour publier une nouvelle version : (1) `scripts/version.sh X.Y.Z` ; (2) tests, validation, commit, puis push avec l'accord de l'utilisateur ; (3) refaire l'archive avec `git archive --format=zip -o cockpit.plugin HEAD -- .claude-plugin commands hooks themes fx types LICENSE README.md tsconfig.json`, l'envoyer à l'utilisateur, qui appuie sur « Save plugin » : un `git push` seul ne met plus à jour la copie du compte. L'archive est ignorée par git.

Détail : changer la version avec `scripts/version.sh X.Y.Z` : il met le même numéro dans `.claude-plugin/plugin.json` (sinon `claude plugin update` ne récupère pas la nouvelle version) et dans `hooks/lib/version.ts` (affiché par `/cockpit:doctor`). Ne pas modifier l'un sans l'autre.

## Reste à faire (dans l'ordre)

Déjà vérifié en vrai : Transférer, la flèche ▾ dans l'app et dans le terminal, la copie du compte (0.1.10 dans `/cockpit:doctor`).

1. Revoir dans l'app la nouvelle présentation de la revue (0.1.12). L'ancienne a été vérifiée dans Safari.
2. Idée mise de côté par l'utilisateur : quand « surfaces : — », `/cockpit:doctor` pourrait expliquer que la barre ne peut pas s'afficher ici (app iPad).
3. Le seuil de compaction auto varie d'une session à l'autre (367k ou 967k pour 1M) : il vient de Claude Code, pas de cockpit ; cause non identifiée.
4. Optionnel : retirer l'ancien plugin `vigie@vigie`, encore installé dans le conteneur de la session précédente, et son dossier `/home/user/vigie`. Il n'est pas dans le dépôt cockpit.

## Pièges connus

- Les tests de la boîte à outils s'écrivent `test(name, async ($, on) => …)`, pas `({ $, on })`.
- `mock.clock` est déjà créé par `world()` dans `tests/helpers.ts` : le réutiliser, ne pas en créer un second.
- Dans un hook, les fonctions qui reçoivent `$` et viennent d'un autre fichier doivent être des déclarations `function`, et les atomes doivent être déclarés dans le même fichier (règle du validateur).
- Le proxy GitHub de la session refuse de modifier les réglages du dépôt, comme sa visibilité : l'utilisateur le fait sur github.com.
- Un `prompt.submit` lancé depuis un hook `command.run` reste bloqué : voir les décisions.
- `/reload-plugins` n'existe pas en connexion distante (app, navigateur) : ouvrir une nouvelle session à la place. Il marche dans un terminal local ou un Codespace.
- Les tests ne peuvent pas importer `plugin.json` (fichier non-code refusé) : la cohérence des versions repose sur `scripts/version.sh`.
- Avec plusieurs cartes `cockpit.plugin` dans une conversation, enregistrer la plus récente, puis ouvrir une nouvelle session : une session ouverte garde l'ancienne version.
- Depuis une session cloud, `SavePlugin` refuse l'envoi direct : il faut envoyer un fichier `cockpit.plugin` à l'utilisateur.

## Préférences de l'utilisateur

- Écrire en français, avec honnêteté et précision : signaler les incertitudes (« à vérifier de ton côté »), ne jamais inventer de sources ni de chiffres.
- Pour les choix, proposer des QCM avec des aperçus ; donner une recommandation quand il la demande.
- Guider pas à pas, et pousser après chaque version qui fonctionne.
- Garder des manipulations simples et rapides.

## Historique des transferts

- 20 décembre 2026 : premier transfert ; cockpit 0.1.9 terminé et poussé, il reste à vérifier en vrai Transférer, la flèche dans le terminal et la revue dans l'app.
- 20 décembre 2026 (2e session) : flèche ▾ et Transférer vérifiés dans l'app ; 0.1.10 (bonne version dans `/cockpit:doctor`, `scripts/version.sh`) ; cockpit enregistré dans le compte claude.ai, script de démarrage supprimé.
- 21 décembre 2026 : flèche ▾ vérifiée dans le terminal (Codespace) ; barre absente de l'app iPad (pas de surface d'affichage) ; installation dans un Codespace documentée.

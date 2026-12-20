# Transfert : état du projet cockpit

Dernière mise à jour : 20 décembre 2026.

## Objectif

**cockpit** est un plugin (mod d'interface) pour Claude Code qui remplace l'ancien plugin master-bar. Il ajoute une barre au-dessus de la zone de saisie : jauges du contexte et des limites 5 h et 7 j, état du cache, boutons. S'y ajoutent une revue avant compaction, des alertes et une préparation de transfert de conversation. Le dépôt est public : `felipemaciasito-cmyk/cockpit`, sous licence Elastic 2.0.

## État actuel (version 0.1.9, branche `main`, tout est poussé)

- **Barre du haut, sur une seule ligne :**
  - flèche ▾ (détails), puis « Contexte », la jauge et le % (le % est rapporté au seuil de compaction automatique) ;
  - ensuite les limites ● 5 h et ● 7 j (avec ⟳ le temps avant remise à zéro dès l'orange), puis le cache ;
  - boutons à droite : Compacter (dès 70 %), Transférer (toujours), Réécrire (toujours) et Brouillon (si un brouillon existe).
  - Dans les apps, la jauge est une barre dessinée. Si la place manque, le texte des limites et du cache est coupé avec « … ».
- **Flèche ▾ :** affiche au-dessus des jauges la ligne de détails (modèle, coût estimé, durée, git, PR, outils et erreurs, dossier). C'est une petite flèche sans contour, en petit texte, qui devient ▴ une fois ouverte. Elle existe dans le terminal et dans les apps. cockpit ne dessine plus rien sous la saisie.
- **Compaction :** revue avant compaction (garder mot pour mot, écrire dans le dépôt ou laisser résumer), épingles réinjectées après chaque compaction, rappel de continuité.
- **Réécrire et `/cockpit:prompt` :** réécriture du brouillon. Le brouillon d'origine est noté dans la conversation sans être lu par Claude.
- **Transférer et `/cockpit:transfert` :** la consigne de transfert est dans `hooks/lib/i18n.ts` (`transferPrompt`) et recopiée dans `commands/transfert.md`.
- **Alertes :** rappel avant la compaction automatique (75 %), budget (5 $ par défaut), limite proche (85 %), cache qui expire, fin de tâche.
- **Installation automatique :** le script de démarrage de l'environnement cloud « Par défaut » ajoute la marketplace, installe ou met à jour cockpit, et écrit la commande `/cockpit-install`.

## Décisions prises (et pourquoi)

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

À chaque modification publiée, changer la version avec `scripts/version.sh X.Y.Z` : il met le même numéro dans `.claude-plugin/plugin.json` (sinon `claude plugin update` ne récupère pas la nouvelle version) et dans `hooks/lib/version.ts` (affiché par `/cockpit:doctor`). Ne pas modifier l'un sans l'autre.

## Reste à faire (dans l'ordre)

1. Vérifier en vrai le bouton **Transférer** : ce fichier est le premier transfert.
2. Vérifier en vrai la flèche ▾ dans un **terminal** : clic ou clavier, avec la barre sélectionnée.
3. Vérifier que la revue avant compaction s'affiche bien dans l'app (elle n'a été vérifiée qu'en tests et dans le terminal).
4. Optionnel : retirer l'ancien plugin `vigie@vigie`, encore installé dans le conteneur de la session précédente, et son dossier `/home/user/vigie`. Il n'est pas dans le dépôt cockpit.

## Pièges connus

- Les tests de la boîte à outils s'écrivent `test(name, async ($, on) => …)`, pas `({ $, on })`.
- `mock.clock` est déjà créé par `world()` dans `tests/helpers.ts` : le réutiliser, ne pas en créer un second.
- Dans un hook, les fonctions qui reçoivent `$` et viennent d'un autre fichier doivent être des déclarations `function`, et les atomes doivent être déclarés dans le même fichier (règle du validateur).
- Le proxy GitHub de la session refuse de modifier les réglages du dépôt, comme sa visibilité : l'utilisateur le fait sur github.com.
- Un `prompt.submit` lancé depuis un hook `command.run` reste bloqué : voir les décisions.

## Préférences de l'utilisateur

- Écrire en français, avec honnêteté et précision : signaler les incertitudes (« à vérifier de ton côté »), ne jamais inventer de sources ni de chiffres.
- Pour les choix, proposer des QCM avec des aperçus ; donner une recommandation quand il la demande.
- Guider pas à pas, et pousser après chaque version qui fonctionne.
- Garder des manipulations simples et rapides.

## Historique des transferts

- 20 décembre 2026 : premier transfert ; cockpit 0.1.9 terminé et poussé, il reste à vérifier en vrai Transférer, la flèche dans le terminal et la revue dans l'app.

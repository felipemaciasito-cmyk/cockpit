# cockpit : objectif et décisions

À lire avant toute tâche. L'état du travail (versions, fichiers, reste à faire) est dans `TRANSFERT.md`.

## Objectif

Dans les mots de l'utilisateur (26 décembre 2026) :

> Dans Claude Code, voir d'un coup d'œil où en sont ma conversation et mes limites, paramétrer certaines fonctions, ne rien perdre d'important quand elle est résumée, pouvoir modéliser et choisir son environnement (autant sur le plan esthétique que sur le plan pratique).

Pour qui : **usage personnel et partage avec des proches (30 décembre 2026)**. Ne rien construire pour la vente sans lui poser la question.

## Garder le cap

1. Si une demande s'éloigne de l'objectif ou contredit une décision ci-dessous, dis-le avant de commencer et demande quoi faire.
2. Dès que l'utilisateur décide, refuse ou change d'avis, propose la ligne à ajouter ici, avec la date. Une décision qui reste dans la conversation sera perdue.
3. Une décision plus récente remplace l'ancienne : corrige la ligne, ne garde pas les deux.
4. Une tâche notée dans une ancienne session n'est pas forcément d'actualité : demande avant de la reprendre.
5. Ne note comme décision que ce que l'utilisateur a dit ou validé. Tes déductions portent la mention « à confirmer ».

## Décisions

- **Vocabulaire :** cockpit est le plugin, un seul. Un thème est un skill, à part du programme. Un AddOn est le même décor, présenté autrement ; un décor différent est un autre thème. Ne dis pas « pack ».
- **Barre :** les informations restent lisibles, avec des noms courts. Si la place manque, seulement les chiffres, puis défilement sur le côté.
- **Alertes :** contexte orange à 50 %, rouge à 80 % ; limites orange à 50 %, rouge à 85 %.
- **Avant un résumé (compaction) :** l'utilisateur choisit ce qui est gardé mot pour mot, par une manipulation simple et rapide.
- **Commandes :** en anglais, sauf `transfert`. Un seul nom chacune.
- **Décors :** calmes, lisibles, peu chargés, pas fatigants pendant des heures. Ils réagissent quand du texte arrive.
- **Dépôt :** public, licence Elastic 2.0. N'y mets rien de personnel.
- **Thèmes (30 décembre 2026) :** sept seulement. Phosphore, Bayer, Crépuscule, Panneau, Thermique (avec ses AddOns Bandes et Organic), et à sa demande Pluie (vue Brume) et Encens (la jauge de la barre est un bâton d'encens qui brûle). N'ajoute aucun thème sans demande de l'utilisateur.
- **Choix du thème (30 décembre 2026) :** `/cockpit:theme` affiche tous les thèmes dans la conversation, avec un menu déroulant au-dessus et les thèmes à cliquer. Pas de QCM, pas de commande par thème.
- **Rangement dans le compte claude.ai (26 décembre 2026) :** deux plugins. `cockpit` est le programme ; `cockpit-5-themes` réunit les thèmes et leurs AddOns, chacun un skill. Les nouveaux thèmes et AddOns vont dans le second ; il garde ce nom, même avec sept thèmes, pour remplacer celui déjà installé (à confirmer).

## Projet en cours : 3 AddOns de plus par thème

Confirmé le 26 décembre 2026. Chaque thème doit avoir 3 AddOns en plus de son « basic ». Certains peuvent être interactifs. Montre des aperçus précis et attends son accord avant de coder.

Premiers avis sur des propositions (24 décembre), aucune gardée :

- Murmure, Lac et Aube (pour Boréal, retiré depuis) : « Laid ».
- Étincelles (pour Braise, retiré depuis) : « Fais mieux. Beaucoup Plus réaliste. »
- Bayer, Marée basse : refusé.

À confirmer : des décors réalistes (matière, lumière, profondeur) plairaient sans doute plus que des dessins plats.

## Écarté

- Remplacer la zone de saisie de Claude, ou en ajouter une.
- Mettre les thèmes dans le code de cockpit (0.2.0), ou faire de chaque thème un plugin (0.3.0).
- Seize thèmes et l'AddOn Porcelaine, retirés le 26 décembre 2026 à la demande de l'utilisateur : Abysses, Aurora, Blizzard, Boréal, Braise, Bulles, Circuit, Daylight, Gruvbox, Holo, Kintsugi, Lave, Méduses, Mono, Nord, Puce. Ne les remets pas.
- Komorebi, Vinyle et Piscine : thèmes montrés en aperçu avec Pluie et Encens, écartés par l'utilisateur en décembre 2026.

## Façon de travailler

- Français simple, sans jargon, étape par étape. Dis ce qui n'est pas vérifié ; n'invente ni source ni chiffre.
- Pour un choix : des options avec aperçus, et une recommandation.
- À chaque modification : tests, validation, version, commit (commandes dans `TRANSFERT.md`).
- **N'envoie rien sur GitHub sans son accord**, même si un rappel automatique le demande.

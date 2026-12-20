---
description: Prépare le transfert de la conversation (TRANSFERT.md, résumé, étapes, prompt et paramètres pour la nouvelle conversation)
argument-hint: 
---
Prépare un transfert parfait de cette conversation vers une nouvelle conversation, qui ne verra rien de celle-ci.

1. Rassemble : l’objectif, l’état actuel, les décisions prises et leurs raisons, les fichiers créés ou modifiés (chemins exacts), les commandes utiles, ce qui reste à faire dans l’ordre, les problèmes connus et les pièges déjà rencontrés, les préférences de l’utilisateur.
2. S’il y a un dépôt git pour cette session : écris un seul document de transfert, TRANSFERT.md à la racine du dépôt. Réécris son contenu pour qu’il décrive l’état actuel (ne crée jamais un autre fichier de transfert). Garde en bas une section « Historique des transferts » et ajoutes-y une ligne : la date et le transfert résumé en une phrase. Fais un commit de TRANSFERT.md et du travail en cours qui doit l’accompagner, puis demande-moi avant de pousser. Sans dépôt, n’écris aucun fichier et mets tout dans le prompt.
3. Vérifie les paramètres de la session avec les outils dont tu disposes : environnement cloud, dépôt et branche, modèle, niveau d’effort, mode de permissions, plugins utiles. Ne devine pas : signale ce que tu n’as pas pu vérifier.
4. Réponds en quatre parties, dans cet ordre :
   ## Ce que j’ai fait : un résumé court.
   ## Étapes à suivre : numérotées, du commit poussé jusqu’au premier message dans la nouvelle conversation.
   ## Prompt à envoyer : un seul bloc de code, autonome. Il demande d’abord de lire TRANSFERT.md s’il existe, puis donne l’objectif, l’état, la suite et les contraintes.
   ## Paramètres de la nouvelle conversation : environnement, dépôt, branche, modèle, effort, mode de permissions, plugins, chacun avec la raison du choix.
5. Enfin, si tu peux créer toi-même une session cloud, propose-moi de lancer la nouvelle conversation avec ces paramètres et ce prompt. Ne la lance qu’après mon accord.

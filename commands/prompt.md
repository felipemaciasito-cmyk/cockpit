---
description: Claude réécrit ton brouillon en prompt précis, avec tout le contexte de la conversation, puis cockpit le met dans la zone de saisie
argument-hint: <brouillon>
---
Réécris le brouillon ci-dessous en un prompt précis et ambitieux pour la suite de cette conversation. N'exécute pas la demande et n'utilise aucun outil.

Appuie-toi sur tout ce que la conversation a établi : objectifs, décisions prises, fichiers et chemins exacts, contraintes, préférences de l'utilisateur, ce qui reste à faire. Garde l'intention, les faits, les noms et les contraintes du brouillon à l'identique ; écris dans sa langue. Précise le but, ce que « terminé » veut dire et comment le vérifier ; ajoute le niveau d'ambition suivant que l'utilisateur voudrait sans l'avoir demandé, sans inventer de faits.

Réponds avec le prompt réécrit seul, dans un unique bloc ```text, sans rien avant ni après : cockpit le place ensuite dans la zone de saisie pour que l'utilisateur le relise avant de l'envoyer.

Brouillon :

$ARGUMENTS

# Import en 0.5.1 : formats et commandes

> cockpit · 2026-12-24 · réponse de Claude

L'import est amélioré dans la 0.5.1, et les deux fichiers à jour sont juste au-dessus.

**Ce qui marche maintenant**
- **Tous les fichiers sont acceptés :** `Thm. ….skill`, `AdO. ….skill`, `.json`, ou `cockpit.zip` pour tout importer d'un coup.
- **Deux commandes, même effet :** `/cockpit:theme import` et `/cockpit:addon import` (aussi avec `ao` et `addo`).
- **Bug corrigé :** un AddOn s'ajoute à un thème que tu viens d'importer. Avant, il était refusé.
- **Dans un ZIP, l'ordre n'a pas d'importance :** cockpit prend les thèmes d'abord, puis leurs AddOns. S'il y a plusieurs thèmes, il garde celui que tu as déjà mis.

**Vérifié en ligne de commande :** le ZIP entier s'importe en une fois, avec ses 21 thèmes et ses 3 AddOns. Les 101 tests passent.

**Pas encore vérifié :** ce que Safari fait d'un fichier joint à une commande « / ».

## Pour tester
1. Enregistre `cockpit.plugin` (0.5.1). Tes fichiers de thèmes et d'AddOns n'ont pas changé.
2. Crée une session avec **+**.
3. Joins `cockpit.zip`, écris `/cockpit:theme import` et envoie.
4. Tape `/cockpit:theme kintsugi porcelaine`.

L'import dure le temps de la session. Pour garder un thème, enregistre sa carte `.skill`.

Je pousse la 0.5.1 sur GitHub (branche main) ? Ça enverra aussi un petit commit de cockpit, qui a gardé deux de mes réponses dans `docs/cockpit` pendant sa revue avant compaction.

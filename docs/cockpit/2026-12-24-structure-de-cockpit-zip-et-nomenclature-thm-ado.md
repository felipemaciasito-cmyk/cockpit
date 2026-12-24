# Structure de cockpit.zip et nomenclature Thm./AdO.

> cockpit · 2026-12-24 · réponse de Claude

Tout est au-dessus : le ZIP rangé en dossiers, puis chaque fichier séparément, avec ta nomenclature.

```
cockpit.zip
├─ LISEZ-MOI.txt
├─ 1. Plugin     cockpit.plugin
├─ 2. Thèmes
│   ├─ Avec décor    Thm. Kintsugi, Thm. Méduses, Thm. Lave…   (16)
│   └─ Barre seule   Thm. Nord, Thm. Aurora…                   (5)
└─ 3. AddOns
    ├─ Kintsugi      AdO. Porcelaine
    └─ Thermique     AdO. Bandes, AdO. Organic
```

**Ce que ça change dans cockpit (0.5.0) :** chaque AddOn a maintenant son propre fichier, séparé de son thème. L'AddOn de base, comme « Kintsugi basic », reste dans le fichier du thème. Si tu installes un AddOn sans son thème, il attend, et `/cockpit:doctor` te dit quel thème installer.

**À quoi sert chaque envoi**
- **Le ZIP** sert à télécharger et garder le tout.
- **Les cartes une par une** servent à installer, directement ici.

**Vérifié :** j'ai installé en ligne de commande tout le contenu du ZIP, et cockpit retrouve les 21 thèmes et les 3 AddOns. Les 98 tests passent.
**Pas encore vérifié :** l'enregistrement d'un skill depuis Safari, et s'il accepte ces noms de fichiers avec un point et un espace.

## Pour tester
1. Enregistre la carte `cockpit.plugin` (0.5.0).
2. Enregistre `Thm. Kintsugi`, puis `AdO. Porcelaine`.
3. Crée une session avec **+** et tape `/cockpit:theme kintsugi porcelaine`.

Si ça marche, enregistre les autres. Ignore toutes les cartes envoyées avant celles-ci.

Je pousse la 0.5.0 sur GitHub (branche main) ? Ça enverra aussi les commits de la 0.3.0 et de la 0.4.0, qui sont juste avant.

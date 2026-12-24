# Vocabulaire : plugin cockpit, thèmes et AddOns

> cockpit · 2026-12-24 · réponse de Claude

Tu as raison, j'ai mélangé les trois. Voici comment je comprends tes mots, corrige-moi si besoin :

```
cockpit                    = le PLUGIN, il n'y en a qu'un
└─ utilise des THÈMES      = Thermique, Bayer… à part, installés comme des skills
   └─ avec leurs ADDONS    = Thermique basic, Bandes, Organic
```

**Mes deux erreurs**
- **Plugin et thème :** j'ai fait de chaque thème un plugin (`cockpit-theme-kintsugi.plugin`), alors que tu voulais un seul plugin, cockpit.
- **Thème et AddOn :** j'ai appelé « AddOn » des décors complètement différents. Blizzard, Méduses, Puce et Bulles sont plutôt des thèmes à part entière. Un AddOn devrait rester une déclinaison du même décor, comme Bandes pour Thermique.

## Mes deux questions

**1. Comment s'installe un thème ?**
- **A (mon conseil) : comme un vrai skill.** Un fichier `kintsugi.skill` par thème, avec tous ses AddOns dedans. Je viens de vérifier que Claude Code range les skills de ton compte dans un dossier que cockpit peut lire. cockpit resterait ton seul plugin. Il reste à essayer l'enregistrement dans Safari.
- **B : comme un plugin**, ce que j'ai fait dans la 0.3.0.

**2. Qu'est-ce qu'un AddOn ?**
- **A (mon conseil) : le même décor, présenté autrement.** Porcelaine reste un AddOn de Kintsugi, puisque ce sont les mêmes fissures, en clair. Blizzard, Méduses, Puce, Bulles et Braise deviennent des thèmes, chacun avec son propre basic.
- **B : une autre scène dans le même esprit.** On garde les AddOns actuels.

En attendant, **n'enregistre pas les cartes de la 0.3.0** (cockpit et thèmes) : elles vont changer. Je n'ai rien modifié ni poussé depuis ton message.

Je pars sur 1A et 2A ?

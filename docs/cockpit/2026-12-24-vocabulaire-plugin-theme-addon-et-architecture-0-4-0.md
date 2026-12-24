# Vocabulaire Plugin / Thème / AddOn et architecture 0.4.0

> cockpit · 2026-12-24 · réponse de Claude

C'est refait dans la 0.4.0, avec tes mots :

| Mot | Ce que c'est | Fichier |
|---|---|---|
| **Plugin** | cockpit, et rien d'autre | `cockpit.plugin` |
| **Thème** | un décor à part, installé comme un skill | `cockpit-theme-kintsugi.skill` |
| **AddOn** | le même décor, présenté autrement | rangé dans le fichier de son thème |

**Ce qui a changé**
- cockpit cherche les thèmes parmi tes skills. Installer un skill ajoute le thème à `/cockpit:theme`, et le supprimer l'enlève.
- Blizzard, Méduses, Puce, Bulles et Braise sont devenus des thèmes, avec leurs propres couleurs et leur propre barre.
- Thermique garde ses AddOns Bandes et Organic, et Kintsugi garde Porcelaine. Les autres n'ont que leur basic pour l'instant.

**Vérifié en ligne de commande :** cockpit trouve bien les thèmes installés comme skills, y compris dans le dossier où arrivent ceux de ton compte. Les 98 tests passent.

**Pas encore vérifié :** l'enregistrement d'un `.skill` depuis Safari, et son arrivée dans une nouvelle session.

## Pour tester
1. Enregistre la carte `cockpit.plugin` (0.4.0).
2. Enregistre **un seul** thème : `cockpit-theme-kintsugi.skill`.
3. Crée une session avec **+** et tape `/cockpit:theme` : Kintsugi doit être dans la liste.
4. Tape `/cockpit:theme kintsugi porcelaine` pour voir son AddOn.
5. Si tout est bon, enregistre les autres thèmes que tu veux.

Prends seulement les thèmes que tu utilises : chaque skill ajoute une phrase de description à ce que Claude lit dans tes sessions. Ignore les cartes de la 0.3.0, et si tu en as enregistré, supprime les plugins `cockpit-theme-…` et `cockpit-themes`.

Je pousse la 0.4.0 sur GitHub (branche main) ? Ça enverra aussi le commit de la 0.3.0, qui est juste avant.

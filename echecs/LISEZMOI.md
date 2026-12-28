# Échecs d'Ivoire, version 1.0.1

Jeu d'échecs en 3D : pièces Staunton en ivoire, table en bois rouge. HTML, CSS et JavaScript, sans compte ni serveur.

- **Jouer sans rien installer** : ouvrir `Echecs-d-Ivoire.html` dans un navigateur.
- **PWA** : mettre le dossier sur un hébergement HTTPS (GitHub Pages par exemple), puis « Installer » depuis le navigateur.
- **Contrôler les règles** : `node outils/verifier.js` (positions de référence « perft » et mats).

## Fichiers

| Fichier | Rôle |
|---|---|
| `js/moteur.js` | Règles et adversaire (alpha-bêta, table de transpositions). Niveaux dans `NIVEAUX` |
| `js/ouvertures.js` | Répertoire et noms d'ouvertures |
| `js/vue3d.js` | Scène 3D : ivoire, bois, lumière, caméra |
| `js/jeu.js` | Partie, pendule, menus, sauvegarde |
| `js/formes.js` | Volumes des pièces, produits par `outils/sculpter.py` |
| `outils/rendus.py`, `outils/assembler.js` | Images des pièces et icônes ; version en un seul fichier |

Nouvelle version : changer `VERSION` dans `js/jeu.js` et `CACHE` dans `sw.js`, puis `node outils/assembler.js`.

Licences : three.js 0.170 (MIT) ; polices Marcellus et Alegreya Sans (SIL OFL) ; tables d'évaluation « PeSTO » de Ronald Friederich.

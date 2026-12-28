# Les Chats Malins, version 2.0.0

Jeu de logique en HTML, CSS et JavaScript pur. Aucun compte, aucune dépendance.

## Jouer

- **Tout de suite, sans rien installer** : ouvrir `Les-Chats-Malins.html` dans un navigateur. Tout est dans ce seul fichier.
- **En application installée (PWA)** : mettre le dossier sur un hébergement HTTPS, par exemple GitHub Pages (dépôt, puis Settings > Pages > branche `main`), et ouvrir l'adresse sur le téléphone.
  - Android et ordinateur (Chrome, Edge) : bouton « Installer l'appli » en bas de l'accueil, ou menu du navigateur.
  - iPhone et iPad (Safari) : Partager > Sur l'écran d'accueil.
  - Après la première ouverture, le jeu fonctionne hors connexion.

Un navigateur refuse d'installer une PWA depuis un simple fichier : l'adresse HTTPS est obligatoire pour cette étape seulement.

## Modifier ou ajouter une grille

Tout est dans `js/niveaux.js`. Une lettre représente une région de couleur :

    {
      id: "n6", nom: "Maître", difficulte: [5, 7], tempsCible: 900,
      grille: [
        "AAAAAAA",
        "AABBACD",
        ...
      ]
    }

- N lignes de N lettres, avec exactement N lettres différentes (10 au maximum, une par couleur).
- Chaque région est d'un seul tenant (cases reliées par un côté).
- `id` : unique, et à ne plus changer ensuite, car la progression y est attachée.
- `difficulte` : techniques admises pour « Autre grille », de 1 (facile) à 7 (très dur).
- `tempsCible` : en secondes, pour l'étoile de rapidité.
- `bonus: true` : niveau ouvert dès le départ, hors de la suite à débloquer.

Les niveaux se débloquent dans l'ordre du fichier. Une grille sans solution est ignorée au démarrage, avec la raison dans la console.

Contrôler les grilles (Node.js) : `node outils/verifier.js`
En fabriquer une : dans la console du navigateur, `Moteur.ecrire(8, Moteur.generer(8, {min: 3, max: 4}).reg)`

## Grille évolutive

Dans `js/jeu.js`, la ligne `PALIERS` donne `[taille, difficulté min, difficulté max]`. Chaque palier dure trois étapes, le dernier est sans fin.

## Score

`200 × taille − 2 par seconde − 100 par indice − 40 par chat posé en conflit`, avec un minimum de `20 × taille`.

## Publier une nouvelle version

1. Changer `VERSION` dans `js/jeu.js` et `CACHE` dans `sw.js` (sinon les téléphones gardent l'ancienne).
2. `node outils/assembler.js` pour refaire le fichier unique.

## Fichiers

| Fichier | Rôle |
|---|---|
| `js/moteur.js` | Règles, résolution, indices, génération |
| `js/niveaux.js` | Les grilles |
| `js/vue3d.js` | Plateau et chats en 3D, pelages (`PELAGES`) |
| `js/formes.js` | Volumes des chats, produits par `outils/sculpter.py` |
| `js/three.min.js` | Bibliothèque 3D three.js 0.170 (licence MIT) |
| `js/jeu.js` | Interface, score, sauvegarde |
| `sw.js`, `manifest.webmanifest` | Installation et mode hors connexion |

Police Grandstander : licence SIL OFL, voir `polices/`. Les images de l'accueil et des boutons sont des rendus du jeu, refaits par `outils/rendus.py`.

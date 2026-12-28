/* LES CHATS MALINS — les niveaux. Pour modifier ou ajouter une grille : voir LISEZMOI.md.
   Une lettre = une région de couleur. N lignes de N lettres, N régions d'un seul tenant.
   difficulte : [min, max] des techniques admises pour les grilles créées par « Autre grille ».
   tempsCible : en secondes, pour gagner l'étoile de rapidité. */
const NIVEAUX = [
  {
    id: "n1", nom: "Débutant", difficulte: [1, 2], tempsCible: 90,
    grille: [
      "BAAAAA",
      "BBBAAA",
      "BBBAAC",
      "DDDEEC",
      "FEEECC",
      "FEECCC"
    ]
  },
  {
    id: "n2", nom: "Facile", difficulte: [2, 3], tempsCible: 180,
    grille: [
      "BBBBAAA",
      "CDDBBBA",
      "CCDBBBA",
      "CCDDBAA",
      "ECDDDAA",
      "EGGGGFF",
      "GGGGGGG"
    ]
  },
  {
    id: "n3", nom: "Intermédiaire", difficulte: [3, 4], tempsCible: 300,
    grille: [
      "AAAAAEBB",
      "CCACEEBB",
      "CCCCCEBB",
      "DDDCEEBB",
      "DFDCEEBB",
      "HFDGGEEE",
      "HHHGGGGE",
      "HHGGGGGG"
    ]
  },
  {
    id: "n4", nom: "Difficile", difficulte: [4, 5], tempsCible: 540,
    grille: [
      "AAAABCCCC",
      "ADDBBCCCC",
      "DDDBGGGCE",
      "DFDGGGGGE",
      "FFDDGGGEE",
      "FHHHGGEEI",
      "HHHHGGIII",
      "HHHHIIIII",
      "HHHHIIIII"
    ]
  },
  {
    id: "n5", nom: "Expert", difficulte: [5, 6], tempsCible: 840,
    grille: [
      "DDAAABBCCC",
      "DDABBBBCCC",
      "DDADEEBBEC",
      "GDDDEEEEEF",
      "GGDDFEEFFF",
      "GGDDFFFFHH",
      "GGDGGFHHHH",
      "GGDGGFHHHH",
      "GGGGJJIHHH",
      "GGJJJJIIHH"
    ]
  },
  {
    id: "photo", nom: "La grille de la photo", bonus: true, difficulte: [2, 3], tempsCible: 420,
    grille: [
      "AAAAAAA",
      "AABBACD",
      "EAFBBCD",
      "EAFFCCC",
      "EAAFFFF",
      "EEEEEFF",
      "EGGGGGG"
    ]
  }
];
if (typeof module !== "undefined") module.exports = NIVEAUX;

/* Contrôle toutes les grilles :  node outils/verifier.js
   Avec un nombre en plus, fabrique et contrôle aussi ce nombre de grilles par niveau :  node outils/verifier.js 50 */
const Moteur = require("../js/moteur.js"), NIVEAUX = require("../js/niveaux.js");
let erreurs = 0;
for (const niv of NIVEAUX) {
  try {
    const { n, reg } = Moteur.lire(niv.grille), c = Moteur.controler(n, reg), a = Moteur.analyser(n, reg);
    if (!c.ok) throw new Error(c.raison);
    console.log(`OK  ${niv.id} ${niv.nom} ${n}×${n} | ${c.unique ? "solution unique" : "ATTENTION : plusieurs solutions"} | ${a.difficulte ? "sans deviner, difficulté " + a.difficulte : "ATTENTION : il faut deviner"}`);
    let faites = 0;
    for (let i = 0; i < (+process.argv[2] || 0); i++) {
      const g = Moteur.generer(n, { min: niv.difficulte[0], max: niv.difficulte[1], duree: 15000 });
      if (!g) continue;
      const k = Moteur.controler(n, g.reg);
      if (!k.ok || !k.unique) throw new Error("grille générée invalide");
      faites++;
    }
    if (process.argv[2]) console.log(`    ${faites} grilles générées, toutes valides et à solution unique`);
  } catch (e) { erreurs++; console.log(`ERREUR ${niv.id} : ${e.message}`); }
}
process.exit(erreurs ? 1 : 0);

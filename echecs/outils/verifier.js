/* Contrôle les règles sur les positions de référence « perft », puis quelques mats :  node outils/verifier.js */
const M = require("../js/moteur.js")(); let ko = 0;
const teste = (nom, a, b) => { const ok = a === b; ko += !ok; console.log(ok ? "OK    " : "ERREUR", nom, a, ok ? "" : "attendu " + b); };
for (const [nom, fen, d, n] of [["départ", undefined, 4, 197281], ["Kiwipete", "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1", 3, 97862], ["finale", "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", 5, 674624],
  ["promotions", "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1", 4, 422333], ["position 5", "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8", 3, 62379], ["position 6", "r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10", 3, 89890]])
  { M.charger(fen); const h = M.fen(); teste(nom + " profondeur " + d, M.perft(d), n); teste("  position intacte", M.fen(), h); }
for (const [nom, fen, c] of [["mat en 1", "6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1", "d1d8"], ["mat en 2", "r1bq2r1/b4pk1/p1pp1p2/1p2pP2/1P2P1PB/3P4/1PPQ2P1/R3K2R w KQ - 0 1", "d2h6"], ["gain de dame", "4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1", "c3d5"]]) { M.charger(fen); teste(nom, M.uci(M.reflechir({ temps: 3000 }).coup), c); }
M.charger(); const r = M.reflechir({ temps: 3000 }); console.log(`Vitesse : profondeur ${r.profondeur}, ${Math.round(r.noeuds / 3000)} 000 positions par seconde`);
process.exit(ko ? 1 : 0);

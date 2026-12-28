/* LES CHATS MALINS — moteur mathématique (aucune dépendance, aucun accès à l'écran)
   Grille : tableau plat de n×n numéros de région (0 … n-1). Une case = ligne*n + colonne. */
const Moteur = (() => {
  "use strict";

  /* "AABB/ACCB/…" ou ["AABB","ACCB",…]  ->  { n, reg } */
  function lire(grille) {
    const lignes = Array.isArray(grille) ? grille : grille.split("/");
    const n = lignes.length, noms = [], reg = [];
    for (const l of lignes) {
      if (l.length !== n) throw new Error(`La grille doit être carrée : ${n} lignes, mais une ligne de ${l.length} lettres.`);
      for (const c of l) {
        if (!noms.includes(c)) noms.push(c);
        reg.push(noms.indexOf(c));
      }
    }
    if (noms.length !== n) throw new Error(`Il faut ${n} régions, la grille en contient ${noms.length}.`);
    return { n, reg };
  }

  const ecrire = (n, reg) =>
    Array.from({ length: n }, (_, r) => reg.slice(r * n, r * n + n).map(x => String.fromCharCode(65 + x)).join(""));

  function voisins4(c, n) {
    const r = Math.floor(c / n), k = c % n, v = [];
    if (r > 0) v.push(c - n);
    if (r < n - 1) v.push(c + n);
    if (k > 0) v.push(c - 1);
    if (k < n - 1) v.push(c + 1);
    return v;
  }

  const seTouchent = (a, b, n) =>
    a !== b && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs(a % n - b % n) <= 1;

  /* Une région doit être d'un seul tenant. */
  function connexe(reg, n, id) {
    const cases = [];
    reg.forEach((x, i) => x === id && cases.push(i));
    if (!cases.length) return false;
    const vus = new Set([cases[0]]), pile = [cases[0]];
    while (pile.length)
      for (const v of voisins4(pile.pop(), n))
        if (reg[v] === id && !vus.has(v)) { vus.add(v); pile.push(v); }
    return vus.size === cases.length;
  }

  /* ---------- VALIDATION : seule autorité pour déclarer une victoire ---------- */
  function valider(n, reg, chats) {
    const fautes = { ligne: [], colonne: [], region: [], contact: [] }, enFaute = new Set();
    for (let i = 0; i < chats.length; i++)
      for (let j = i + 1; j < chats.length; j++) {
        const a = chats[i], b = chats[j], paire = [a, b];
        const note = type => { fautes[type].push(paire); enFaute.add(a); enFaute.add(b); };
        if (Math.floor(a / n) === Math.floor(b / n)) note("ligne");
        if (a % n === b % n) note("colonne");
        if (reg[a] === reg[b]) note("region");
        if (seTouchent(a, b, n)) note("contact");
      }
    const regions = new Set(chats.map(c => reg[c])).size;
    const sansFaute = enFaute.size === 0;
    return {
      fautes, enFaute, regions, sansFaute,
      gagne: sansFaute && chats.length === n && new Set(chats).size === n && regions === n
    };
  }

  /* ---------- RÉSOLUTION exhaustive : renvoie jusqu'à `max` solutions ---------- */
  function resoudre(n, reg, max = 2) {
    const trouvees = [], sol = [];
    (function ligne(r, cols, regs, prec) {
      if (r === n) { trouvees.push(sol.slice()); return; }
      for (let k = 0; k < n && trouvees.length < max; k++) {
        const g = reg[r * n + k];
        if (cols >> k & 1 || regs >> g & 1 || Math.abs(k - prec) <= 1) continue;
        sol[r] = r * n + k;
        ligne(r + 1, cols | 1 << k, regs | 1 << g, k);
      }
    })(0, 0, 0, -9);
    return trouvees;
  }

  /* ---------- DÉDUCTION : raisonne comme un joueur, sans deviner ----------
     Renvoie la prochaine étape logique :
     { type:"chat", cases:[c], zone, niveau, texte } ou { type:"croix", cases:[…], zone, niveau, texte } */
  function possibles(n, reg, chats, croix = []) {
    const ok = new Array(n * n).fill(true);
    for (const x of croix) ok[x] = false;
    for (const c of chats)
      for (let i = 0; i < n * n; i++)
        if (i === c || Math.floor(i / n) === Math.floor(c / n) || i % n === c % n || reg[i] === reg[c] || seTouchent(i, c, n)) ok[i] = false;
    return ok;
  }

  function* combinaisons(liste, k, debut = 0, pris = []) {
    if (pris.length === k) { yield pris.slice(); return; }
    for (let i = debut; i < liste.length; i++) { pris.push(liste[i]); yield* combinaisons(liste, k, i + 1, pris); pris.pop(); }
  }

  function deduire(n, reg, chats, croix = [], nomRegion = i => `région ${i + 1}`, absurde = true) {
    const ok = possibles(n, reg, chats, croix);
    const dim = {
      region: i => reg[i], ligne: i => Math.floor(i / n), colonne: i => i % n
    };
    const nom = (t, u) => t === "region" ? `la ${nomRegion(u)}` : `la ${t} ${u + 1}`;
    const cap = s => s[0].toUpperCase() + s.slice(1);
    const libres = [];
    for (let i = 0; i < n * n; i++) if (ok[i]) libres.push(i);
    const zones = [];
    for (const t of ["region", "ligne", "colonne"])
      for (let u = 0; u < n; u++)
        if (!chats.some(c => dim[t](c) === u)) {
          const cases = libres.filter(i => dim[t](i) === u);
          if (!cases.length) return { type: "impasse", cases: [], niveau: 0 };
          zones.push({ t, u, cases });
        }

    // 1. Une zone n'a plus qu'une case possible
    for (const z of zones) if (z.cases.length === 1)
      return { type: "chat", niveau: 1, cases: z.cases, zone: z.cases, texte: `${cap(nom(z.t, z.u))} n'a plus qu'une seule case possible : le chat est ici.` };

    // k zones enfermées dans k lignes / colonnes / régions
    const enfermement = k => {
      for (const [a, b] of [["region", "ligne"], ["region", "colonne"], ["ligne", "region"], ["colonne", "region"]])
        for (const groupe of combinaisons(zones.filter(z => z.t === a), k)) {
          const dedans = groupe.flatMap(z => z.cases), cibles = new Set(dedans.map(dim[b]));
          if (cibles.size !== k) continue;
          const src = new Set(groupe.map(z => z.u));
          const out = libres.filter(i => cibles.has(dim[b](i)) && !src.has(dim[a](i)));
          if (!out.length) continue;
          const A = groupe.map(z => nom(a, z.u)).join(k > 2 ? ", " : " et "), B = [...cibles].map(u => nom(b, u)).join(k > 2 ? ", " : " et ");
          return {
            type: "croix", niveau: k === 1 ? 2 : k + 2, cases: out, zone: dedans,
            texte: k === 1 ? `Le chat de ${A} est forcément dans ${B}. Les autres cases de ${B} sont exclues.`
              : `À elles ${k}, ${A} occupent forcément ${B}. Aucun autre chat ne peut y aller.`
          };
        }
      return null;
    };
    let d = enfermement(1);
    if (d) return d;

    // 3. Un chat ici priverait une zone entière de toute place
    for (const z of zones) {
      const out = libres.filter(c => !z.cases.includes(c) && z.cases.every(i =>
        dim.ligne(i) === dim.ligne(c) || dim.colonne(i) === dim.colonne(c) || reg[i] === reg[c] || seTouchent(i, c, n)));
      if (out.length) return {
        type: "croix", niveau: 3, cases: out, zone: z.cases,
        texte: `Un chat sur ${out.length > 1 ? "ces cases" : "cette case"} ne laisserait plus aucune place dans ${nom(z.t, z.u)}.`
      };
    }
    for (const k of [2, 3, 4]) if ((d = enfermement(k))) return d;

    // 7. Raisonnement par l'absurde : un chat ici mènerait, de case obligée en case obligée, à une impasse
    if (absurde) for (const c of libres) {
      const essai = chats.concat(c);
      for (let e; essai.length < n && (e = deduire(n, reg, essai, croix, nomRegion, false)) && e.type !== "croix";) {
        if (e.type === "impasse") return { type: "croix", niveau: 7, cases: [c], zone: [c], texte: "Avec un chat sur cette case, une zone finirait sans aucune place libre. On peut l'exclure." };
        essai.push(...e.cases);
      }
    }
    return null;
  }

  /* Résout uniquement par logique. difficulte = technique la plus dure (1 à 7), 0 si la logique ne suffit pas. */
  function analyser(n, reg) {
    const chats = [], croix = [];
    let difficulte = 0, etapes = 0;
    while (chats.length < n) {
      const d = deduire(n, reg, chats, croix);
      if (!d || d.type === "impasse") return { difficulte: 0, etapes };
      difficulte = Math.max(difficulte, d.niveau); etapes++;
      (d.type === "chat" ? chats : croix).push(...d.cases);
    }
    return { difficulte, etapes, chats };
  }

  /* ---------- GÉNÉRATION ---------- */
  function melanger(t, alea) {
    for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
    return t;
  }

  function solutionAuHasard(n, alea) {
    const sol = [];
    const poser = (r, prec) => {
      if (r === n) return true;
      for (const k of melanger([...Array(n).keys()], alea)) {
        if (Math.abs(k - prec) <= 1 || sol.some(c => c % n === k)) continue;
        sol.push(r * n + k);
        if (poser(r + 1, k)) return true;
        sol.pop();
      }
      return false;
    };
    poser(0, -9);
    return sol;
  }

  function essai(n, alea) {
    const sol = solutionAuHasard(n, alea), reg = new Array(n * n).fill(-1);
    sol.forEach((c, i) => reg[c] = i);
    const appetit = sol.map(() => .25 + alea());
    let reste = n * n - n;
    while (reste) {                                   // les régions poussent autour de leur chat
      const c = Math.floor(alea() * n * n);
      if (reg[c] >= 0) continue;
      const v = voisins4(c, n).filter(i => reg[i] >= 0);
      if (!v.length) continue;
      const g = reg[v[Math.floor(alea() * v.length)]];
      if (alea() < appetit[g]) { reg[c] = g; reste--; }
    }
    for (let t = 0; t < 150; t++) {                   // on retouche jusqu'à une solution unique
      const autre = resoudre(n, reg, 3).find(s => s.some((c, i) => c !== sol[i]));
      if (!autre) return reg;
      let change = false;
      for (const c of melanger(autre.filter(c => !sol.includes(c)), alea)) {
        const avant = reg[c];
        for (const g of melanger([...new Set(voisins4(c, n).map(i => reg[i]))].filter(g => g !== avant), alea)) {
          reg[c] = g;
          if (connexe(reg, n, avant)) { change = true; break; }
          reg[c] = avant;
        }
        if (change) break;
      }
      if (!change) return null;
    }
    return null;
  }

  /* Une grille à solution unique, résoluble sans deviner, de difficulté min…max.
     Renvoie null si rien n'est trouvé dans le temps imparti (ms). */
  function generer(n, { min = 1, max = 6, duree = 1500, alea = Math.random } = {}) {
    const fin = Date.now() + duree;
    while (Date.now() < fin) {
      const reg = essai(n, alea);
      if (!reg) continue;
      const tailles = Array(n).fill(0); reg.forEach(g => tailles[g]++);
      if (tailles.filter(t => t === 1).length > 1) continue;
      const a = analyser(n, reg);
      if (a.difficulte >= min && a.difficulte <= max && controler(n, reg).ok) return { n, reg, ...a };
    }
    return null;
  }

  /* Rotation / miroir : 8 variantes toujours valides d'une même grille. */
  function transformer(n, reg, t) {
    return reg.map((_, i) => {
      let r = Math.floor(i / n), k = i % n;
      if (t & 1) k = n - 1 - k;
      if (t & 2) r = n - 1 - r;
      if (t & 4) [r, k] = [k, r];
      return reg[r * n + k];
    });
  }

  /* Contrôle complet d'une grille avant de la proposer au joueur. */
  function controler(n, reg) {
    for (let g = 0; g < n; g++) if (!connexe(reg, n, g)) return { ok: false, raison: `La région ${String.fromCharCode(65 + g)} est absente ou coupée en morceaux.` };
    const s = resoudre(n, reg, 2);
    if (!s.length) return { ok: false, raison: "Aucune solution." };
    if (!valider(n, reg, s[0]).gagne) return { ok: false, raison: "Solution refusée par le validateur." };
    return { ok: true, unique: s.length === 1, solution: s[0] };
  }

  return { lire, ecrire, valider, resoudre, possibles, deduire, analyser, generer, transformer, controler, seTouchent };
})();
if (typeof module !== "undefined") module.exports = Moteur;

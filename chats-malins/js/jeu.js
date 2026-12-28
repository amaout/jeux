/* LES CHATS MALINS — interface et déroulement du jeu. Les règles sont dans moteur.js. */
{
"use strict";
const VERSION = "2.0.0", CLE = "chats-malins-v1";
const COULEURS = [
  ["rose", "#DDABC0"], ["framboise", "#B96C8A"], ["fuchsia", "#EFA3E6"], ["violette", "#9A86D6"], ["orange", "#F3AE75"],
  ["jaune", "#E6DB78"], ["verte", "#9CC8AC"], ["bleue", "#8BCBF2"], ["corail", "#EC7D72"], ["bleu canard", "#4F9AA0"]
];
/* Mode évolutif : [taille, difficulté min, difficulté max], trois étapes par palier, le dernier dure sans fin. */
const PALIERS = [[5, 1, 3], [6, 1, 3], [7, 2, 4], [8, 3, 4], [9, 3, 5], [10, 4, 6], [10, 5, 7]];

const $ = id => document.getElementById(id);
const ETOILE = '<svg viewBox="0 0 24 24"><path d="M12 2.500l2.900 6.100 6.700.900-4.900 4.600 1.200 6.600L12 17.500l-5.900 3.200 1.200-6.600L2.400 9.500l6.700-.900z"/></svg>';
const CROIX = '<svg class="x" viewBox="0 0 24 24"><path d="M4 4l16 16M20 4L4 20"/></svg>';
const nomRegion = i => "région " + COULEURS[i][0];
const mmss = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

const HUMEURS = ["", "content", "fache", "dodo"];
const dessinerChat = (i, humeur = "") => `<span class="chat" style="--cx:${i % PELAGES.length};--cy:${HUMEURS.indexOf(humeur)}" aria-hidden="true"></span>`;

/* ---------- sauvegarde ---------- */
let S = { niveaux: {}, parties: {}, evo: { etape: 1, record: 1, score: 0 }, options: {}, vuRegles: false };
try { S = { ...S, ...JSON.parse(localStorage.getItem(CLE) || "{}") }; } catch (e) { /* stockage absent : on joue sans */ }
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* idem */ } };

/* ---------- niveaux : chaque grille est contrôlée avant d'être proposée ---------- */
const niveaux = NIVEAUX.map(v => {
  try {
    const g = Moteur.lire(v.grille), c = Moteur.controler(g.n, g.reg);
    if (!c.ok) throw new Error(c.raison);
    if (g.n > COULEURS.length) throw new Error(`${COULEURS.length} régions au maximum.`);
    return { ...v, n: g.n, reg: g.reg };
  } catch (e) { console.error(`Niveau ${v.id} ignoré : ${e.message}`); return null; }
}).filter(Boolean);
const serie = niveaux.filter(v => !v.bonus);
const ouvert = v => v.bonus || serie.indexOf(v) === 0 || !!S.niveaux[serie[serie.indexOf(v) - 1]?.id];

/* ---------- vue 3D : créée à la première partie ; null si l'appareil n'a pas WebGL (le jeu passe alors en 2D) ---------- */
let vue3d;
const en3D = () => {
  if (S.options.plat) return false;
  if (vue3d === undefined) {
    vue3d = creerVue3D($("plateau"), COULEURS.map(c => c[1]));
    vue3d?.toile.addEventListener("webglcontextlost", () => { S.options.plat = true; $("o3d").checked = false; if (P) afficher(); });
    if (!vue3d) { S.options.plat = true; $("l3d").hidden = true; }
  }
  return !!vue3d;
};
function afficher() {
  const oui = en3D();
  $("plateau").classList.toggle("v3d", oui);
  if (oui) vue3d.construire(n, reg);
  vue3d?.activer(oui);
  peindre();
}

/* ---------- partie en cours ---------- */
let P = null, reg = [], n = 0, bilan = null, histo = [], cases = [], mode = "chat", vise = null, dernier = 0;
const palier = e => PALIERS[Math.min(PALIERS.length - 1, Math.floor((e - 1) / 3))];

function score() {
  return Math.max(n * 20, n * 200 - Math.floor(P.temps) * 2 - P.indices * 100 - P.erreurs * 40);
}

function nouvelle(id, taille, grille, cible) {
  return { id, n: taille, grille, cible, chats: [], croix: [], temps: 0, indices: 0, erreurs: 0, fini: false };
}

function fabriquer(taille, min, max, suite) {
  $("attente").firstElementChild.innerHTML = dessinerChat(Math.floor(Math.random() * 10), "content");
  $("attente").hidden = false;
  setTimeout(() => {
    let g = Moteur.generer(taille, { min, max, duree: 2500 }) || Moteur.generer(taille, { duree: 1500 });
    if (!g) {                                       // dernier recours : une grille officielle retournée
      const v = niveaux.find(v => v.n === taille && !v.bonus) || niveaux[0];
      g = { n: v.n, reg: Moteur.transformer(v.n, v.reg, 1 + Math.floor(Math.random() * 7)) };
    }
    $("attente").hidden = true;
    suite(g.n, Moteur.ecrire(g.n, g.reg));
  }, 60);
}

function ouvrirNiveau(v, neuf) {
  const p = S.parties[v.id];
  lancer(!neuf && p && !p.fini ? p : nouvelle(v.id, v.n, v.grille.join("/"), v.tempsCible));
}
function autreGrille(v) {
  fabriquer(v.n, v.difficulte[0], v.difficulte[1], (t, g) => lancer(nouvelle(v.id, t, g, v.tempsCible)));
}
function ouvrirEvo() {
  const p = S.parties.evo;
  if (p && !p.fini) return lancer(p);
  const [t, a, b] = palier(S.evo.etape);
  fabriquer(t, a, b, (t, g) => lancer(nouvelle("evo", t, g, t * t * 6)));
}

function lancer(p) {
  P = p; S.parties[p.id] = p;
  ({ n, reg } = Moteur.lire(p.grille));
  $("fete").replaceChildren(); histo = []; vise = null; dernier = Date.now();
  const v = niveaux.find(v => v.id === p.id);
  $("nomNiveau").textContent = v ? (v.bonus ? v.nom : `${v.nom} ${n} × ${n}`) : `Étape ${S.evo.etape}, grille ${n} × ${n}`;
  $("accueil").hidden = true; $("jeu").hidden = false; $("grille").classList.remove("fini");
  construire();
  dire(p.chats.length ? "Te revoilà ! La partie reprend où tu l'as laissée." : `Trouve la place des ${n} chats.`);
  afficher(); sauver(); scrollTo(0, 0);
}

function construire() {
  const G = $("grille");
  G.style.setProperty("--n", n); G.replaceChildren();
  cases = reg.map((g, i) => {
    const b = document.createElement("button"), r = Math.floor(i / n), k = i % n;
    b.dataset.i = i; b.style.setProperty("--r", COULEURS[g][1]);
    b.className = "case" + (r && reg[i - n] === g ? "" : " bh") + (r < n - 1 && reg[i + n] === g ? "" : " bb") +
      (k && reg[i - 1] === g ? "" : " bg") + (k < n - 1 && reg[i + 1] === g ? "" : " bd");
    b.tabIndex = i ? -1 : 0;
    G.append(b);
    return b;
  });
}

function dire(texte, ton = "") { $("message").textContent = texte.replace(/ ([:!?])/g, "\u00a0$1"); $("message").className = ton; }

function peindre() {
  bilan = Moteur.valider(n, reg, P.chats);
  const libre = S.options.griser ? Moteur.possibles(n, reg, P.chats) : null;
  const G = $("grille");
  G.classList.toggle("contours", !!S.options.contours); G.classList.toggle("croix", mode === "croix");
  cases.forEach((b, i) => {
    const chat = P.chats.includes(i), x = P.croix.includes(i), faute = bilan.enFaute.has(i);
    const etat = chat ? "chat" + (P.fini ? "content" : faute ? "fache" : "") : x ? "x" : "";
    if (b.dataset.etat !== etat) {
      b.dataset.etat = etat;
      b.innerHTML = chat ? dessinerChat(reg[i], P.fini ? "content" : faute ? "fache" : "") : x ? CROIX : "";
    }
    b.classList.toggle("faute", faute);
    b.classList.toggle("exclue", !!libre && !chat && !libre[i]);
    b.classList.toggle("zone", !!vise && vise.zone.includes(i) && !vise.cases.includes(i));
    b.classList.toggle("vise", !!vise && vise.cases.includes(i));
    if (chat) b.style.setProperty("--i", P.chats.indexOf(i));
    b.setAttribute("aria-label", `Ligne ${Math.floor(i / n) + 1}, colonne ${i % n + 1}, ${nomRegion(reg[i])}${chat ? ", chat" + (faute ? " en conflit" : "") : x ? ", croix" : ""}`);
  });
  $("plateau").classList.toggle("croix", mode === "croix");
  if (!S.options.plat) vue3d?.maj({
    chats: P.chats.slice(), croix: P.croix.slice(), faute: bilan.enFaute, exclue: i => !!libre && !P.chats.includes(i) && !libre[i],
    zone: vise ? vise.zone : [], vise: vise ? vise.cases : [], fini: P.fini, contours: !!S.options.contours
  });
  $("cChats").textContent = `${P.chats.length}/${n}`;
  $("cRegions").textContent = `${bilan.regions}/${n}`;
  const f = bilan.fautes, ko = { region: f.region.length, ligne: f.ligne.length + f.colonne.length, contact: f.contact.length };
  for (const li of $("regles").children) li.classList.toggle("non", ko[li.dataset.r] > 0);
  $("annuler").disabled = !histo.length || P.fini;
  $("indice").disabled = $("verifier").disabled = P.fini;
  $("mChat").setAttribute("aria-pressed", mode === "chat"); $("mCroix").setAttribute("aria-pressed", mode === "croix");
  horloge();
}

function horloge() { $("cTemps").textContent = mmss(P.temps); $("cScore").textContent = score(); }

setInterval(() => {
  const t = Date.now(), dt = (t - dernier) / 1000; dernier = t;
  if (!P || P.fini || $("jeu").hidden || document.hidden || !$("attente").hidden || document.querySelector("dialog[open]")) return;
  P.temps += Math.min(dt, 2); horloge();
  if (Math.floor(P.temps) % 5 === 0) sauver();
}, 1000);
addEventListener("pagehide", sauver);

/* ---------- coups ---------- */
const memoriser = () => { histo.push({ chats: P.chats.slice(), croix: P.croix.slice() }); if (histo.length > 300) histo.shift(); };

const FAUTES = {
  region: ([a]) => `Deux chats dans la ${nomRegion(reg[a])}.`,
  ligne: ([a]) => `Deux chats sur la ligne ${Math.floor(a / n) + 1}.`,
  colonne: ([a]) => `Deux chats sur la colonne ${a % n + 1}.`,
  contact: () => "Deux chats se touchent."
};
const premiereFaute = () => { for (const t in FAUTES) if (bilan.fautes[t].length) return FAUTES[t](bilan.fautes[t][0]); };

function apresCoup(pose) {
  vise = null; peindre();
  if (pose !== undefined && bilan.enFaute.has(pose)) { P.erreurs++; horloge(); navigator.vibrate?.(60); }
  if (bilan.gagne) return victoire();
  if (!bilan.sansFaute) dire(premiereFaute(), "non");
  else if (P.chats.length) dire(`Encore ${n - P.chats.length} ${n - P.chats.length > 1 ? "chats" : "chat"} à placer.`);
  else dire(`Trouve la place des ${n} chats.`);
  sauver();
}

function basculerChat(i) {
  if (P.fini) return;
  memoriser();
  if (P.chats.includes(i)) { P.chats = P.chats.filter(c => c !== i); return apresCoup(); }
  P.croix = P.croix.filter(c => c !== i); P.chats = [...P.chats, i];
  apresCoup(i);
}
function mettreCroix(i, oui) {
  if (P.fini || P.chats.includes(i) || P.croix.includes(i) === oui) return;
  P.croix = oui ? [...P.croix, i] : P.croix.filter(c => c !== i);
  vise = null; peindre();
}

/* Toucher = chat (ou croix selon le mode). Appui long ou clic droit = croix. Glisser en mode croix = plusieurs croix. */
{
  const G = $("plateau");
  let appui = 0, ignorer = false, trace = null, souris = true, glisse = null;
  const caseDe = e => e.target === vue3d?.toile ? vue3d.caseA(e.clientX, e.clientY, mode === "chat") : +(e.target.closest?.(".case")?.dataset.i ?? -1);
  G.addEventListener("pointerdown", e => {
    const i = caseDe(e); souris = e.pointerType === "mouse"; ignorer = false;
    if (e.button) return;
    if (e.target === vue3d?.toile && mode === "chat") glisse = { x: e.clientX, y: e.clientY, actif: false };
    if (i < 0 || P.fini) return;
    if (mode === "croix") {
      ignorer = true;
      if (P.chats.includes(i)) return dire("Un chat est déjà là. Passe en mode Chat pour le retirer.");
      memoriser(); trace = !P.croix.includes(i); mettreCroix(i, trace);
      try { G.setPointerCapture(e.pointerId); } catch (x) { /* sans importance */ }
    } else appui = setTimeout(() => {
      if (P.chats.includes(i)) return;
      ignorer = true; glisse = null; memoriser(); mettreCroix(i, !P.croix.includes(i)); navigator.vibrate?.(20); sauver();
    }, 420);
  });
  G.addEventListener("pointermove", e => {
    if (glisse) {                                   // en 3D, glisser fait tourner le plateau
      const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y;
      if (!glisse.actif && Math.hypot(dx, dy) < 10) return;
      if (!glisse.actif) { glisse.actif = ignorer = true; clearTimeout(appui); try { vue3d.toile.setPointerCapture(e.pointerId); } catch (x) { /* idem */ } }
      vue3d.tourner(-dx * .006, souris ? dy * .004 : 0); glisse.x = e.clientX; glisse.y = e.clientY;
      return;
    }
    if (trace === null) return;
    const b = vue3d && !S.options.plat ? vue3d.caseA(e.clientX, e.clientY) : +(document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".case")?.dataset.i ?? -1);
    if (b >= 0) mettreCroix(b, trace);
  });
  const fin = () => { clearTimeout(appui); if (glisse) { glisse = null; vue3d.lacher(); } if (trace !== null) { trace = null; sauver(); } };
  for (const t of ["pointerup", "pointercancel", "pointerleave"]) G.addEventListener(t, fin);
  G.addEventListener("click", e => {
    const i = caseDe(e);
    if (i < 0 || (ignorer && e.detail)) return;
    if (mode === "chat") basculerChat(i);
    else if (!P.fini && !P.chats.includes(i)) { memoriser(); mettreCroix(i, !P.croix.includes(i)); sauver(); }
  });
  G.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) vue3d?.foyer(caseDe(e)); });
  G.addEventListener("focusout", () => vue3d?.foyer(-1));
  G.addEventListener("contextmenu", e => {
    e.preventDefault();
    const i = caseDe(e);
    if (souris && i >= 0 && !P.fini && !P.chats.includes(i)) { memoriser(); mettreCroix(i, !P.croix.includes(i)); sauver(); }
  });
  G.addEventListener("keydown", e => {
    const i = caseDe(e), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key];
    if (i < 0) return;
    if (d) {
      e.preventDefault();
      const j = i + d;
      if (j < 0 || j >= n * n || (Math.abs(d) === 1 && Math.floor(j / n) !== Math.floor(i / n))) return;
      cases[i].tabIndex = -1; cases[j].tabIndex = 0; cases[j].focus();
    } else if (e.key.toLowerCase() === "x" && !P.fini && !P.chats.includes(i)) { memoriser(); mettreCroix(i, !P.croix.includes(i)); sauver(); }
  });
}

/* ---------- boutons ---------- */
$("annuler").onclick = () => { const h = histo.pop(); if (h) { P.chats = h.chats; P.croix = h.croix; apresCoup(); } };

function recommencer() {
  Object.assign(P, { chats: [], croix: [], temps: 0, indices: 0, erreurs: 0, fini: false });
  lancer(P);
}
$("recommencer").onclick = () => P.chats.length || P.croix.length ? $("dRecom").showModal() : recommencer();
$("ouiRecom").onclick = () => { $("dRecom").close(); recommencer(); };

$("verifier").onclick = () => {
  vise = null; peindre();
  if (bilan.gagne) return victoire();
  if (!bilan.sansFaute) return dire(premiereFaute() + " Les chats fâchés sont entourés en rouge.", "non");
  const m = n - P.chats.length;
  dire(m === n ? "Aucun chat posé pour l'instant." : `Les trois règles sont respectées. Il manque ${m} ${m > 1 ? "chats" : "chat"}.`, m === n ? "" : "oui");
};

$("indice").onclick = () => {
  P.indices++;
  const solutions = Moteur.resoudre(n, reg, 50);
  const compatible = solutions.filter(s => P.chats.every(c => s.includes(c)));
  if (!compatible.length) {                         // un chat est mal placé : on le montre
    const bonnes = solutions.map(s => P.chats.filter(c => !s.includes(c))).sort((a, b) => a.length - b.length)[0];
    vise = { cases: [bonnes[0]], zone: [] }; peindre(); sauver();
    return dire("Ce chat n'est pas à sa place. Retire-le.", "non");
  }
  const bonne = compatible.find(s => !P.croix.some(c => s.includes(c)));
  if (!bonne) {
    vise = { cases: P.croix.filter(c => compatible[0].includes(c)).slice(0, 1), zone: [] }; peindre(); sauver();
    return dire("Cette croix cache la place d'un chat. Enlève-la.", "non");
  }
  let d = Moteur.deduire(n, reg, P.chats, P.croix, nomRegion);
  if (!d || d.type === "impasse") d = { type: "chat", cases: [bonne.find(c => !P.chats.includes(c))], zone: [], texte: "Un chat dort ici." };
  memoriser();
  if (d.type === "chat") P.chats = [...P.chats, ...d.cases];
  else P.croix = [...P.croix, ...d.cases];
  vise = d; peindre(); sauver();
  if (bilan.gagne) return victoire();
  dire(d.texte);
};

const passer = m => { mode = m; peindre(); };
$("mChat").onclick = () => passer("chat");
$("mCroix").onclick = () => passer("croix");
$("o3d").checked = !S.options.plat;
$("o3d").onchange = e => { S.options.plat = !e.target.checked; sauver(); afficher(); };
for (const [id, cle] of [["oGriser", "griser"], ["oContours", "contours"]]) {
  $(id).checked = !!S.options[cle];
  $(id).onchange = e => { S.options[cle] = e.target.checked; sauver(); peindre(); };
}

/* ---------- victoire : seulement si Moteur.valider dit que toutes les règles tiennent ---------- */
function victoire() {
  if (P.fini || !Moteur.valider(n, reg, P.chats).gagne) return;
  P.fini = true;
  const pts = score(), evo = P.id === "evo", v = niveaux.find(v => v.id === P.id);
  const etoiles = [[true, "Tous les chats dorment"], [P.indices === 0, "Sans indice"], [P.temps <= P.cible, `Moins de ${mmss(P.cible)}`]];
  const nb = etoiles.filter(e => e[0]).length;
  let record = false;
  if (evo) {
    S.evo.score += pts; S.evo.etape++; S.evo.record = Math.max(S.evo.record, S.evo.etape);
  } else {
    const a = S.niveaux[P.id] || { score: 0, etoiles: 0, temps: Infinity };
    record = a.score > 0 && pts > a.score;
    S.niveaux[P.id] = { score: Math.max(a.score, pts), etoiles: Math.max(a.etoiles, nb), temps: Math.min(a.temps ?? Infinity, Math.floor(P.temps)) };
  }
  vise = null; sauver(); peindre(); dire("Gagné ! Toutes les règles sont respectées.", "oui");
  $("grille").classList.add("fini"); navigator.vibrate?.([40, 60, 40]);
  feter();

  const suivant = v && !v.bonus ? serie[serie.indexOf(v) + 1] : null;
  $("gChat").innerHTML = dessinerChat(reg[P.chats[0]], "content");
  $("tGagne").textContent = evo ? `Étape ${S.evo.etape - 1} réussie !` : "Bravo, tous casés !";
  $("gEtoiles").innerHTML = etoiles.map(([oui, t], i) => `<li class="${oui ? "oui" : ""}" style="--i:${i}">${ETOILE}${t}</li>`).join("");
  $("gScore").textContent = `${pts} points en ${mmss(P.temps)}.` + (record ? " Nouveau record !" : "") + (evo ? ` Total : ${S.evo.score}.` : "");
  const t = evo ? palier(S.evo.etape)[0] : 0;
  $("gSuite").textContent = evo ? (t > n ? `La grille grandit : ${t} × ${t}` : "Étape suivante") : suivant ? `Niveau suivant : ${suivant.nom}` : "Continuer en grille évolutive";
  $("gSuite").onclick = () => { $("dGagne").close(); suivant ? ouvrirNiveau(suivant) : ouvrirEvo(); };
  $("gAutre").hidden = $("gRejouer").hidden = evo;
  $("gAutre").onclick = () => { $("dGagne").close(); autreGrille(v); };
  $("gRejouer").onclick = () => { $("dGagne").close(); recommencer(); };
  const partie = P;
  setTimeout(() => { if (P === partie && P.fini && !$("jeu").hidden && !$("dGagne").open) $("dGagne").showModal(); }, S.options.plat ? 1500 : 2300);
}
$("dGagne").addEventListener("cancel", e => { e.preventDefault(); $("dGagne").close(); menu(); });
$("gMenu").onclick = () => { $("dGagne").close(); menu(); };

function feter() {
  const F = $("fete");
  F.innerHTML = Array.from({ length: 34 }, () => {
    const t = 18 + Math.random() * 22;
    return `<svg viewBox="0 0 24 24" width="${t}" height="${t}" fill="${COULEURS[Math.floor(Math.random() * 10)][1]}" style="left:${Math.random() * 100}%;--a:${Math.random() * 500 - 250}deg;animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .9}s"><ellipse cx="12" cy="16" rx="6" ry="5"/><circle cx="4.500" cy="10.500" r="2.500"/><circle cx="9.500" cy="6" r="2.700"/><circle cx="14.500" cy="6" r="2.700"/><circle cx="19.500" cy="10.500" r="2.500"/></svg>`;
  }).join("");
  setTimeout(() => F.replaceChildren(), 5200);
}

/* ---------- accueil ---------- */
function menu() {
  sauver(); P = null; vue3d?.activer(false);
  $("jeu").hidden = true; $("accueil").hidden = false;
  const e = S.evo, t = palier(e.etape)[0], enCours = S.parties.evo && !S.parties.evo.fini;
  $("evoInfo").textContent = e.etape === 1 && !enCours ? "Commence en 5 × 5, puis grandit jusqu'à 10 × 10" : `Étape ${e.etape}, grille ${t} × ${t}${enCours ? ", en cours" : ""}. ${e.score} points`;
  let total = e.score, max = 0;
  $("niveaux").replaceChildren(...niveaux.map((v, i) => {
    const b = document.createElement("button"), fait = S.niveaux[v.id], p = S.parties[v.id], ok = ouvert(v);
    if (fait) total += fait.score;
    const info = !ok ? `Se débloque après ${serie[serie.indexOf(v) - 1].nom}` : p && !p.fini && p.chats.length ? `En cours, ${p.chats.length} chats sur ${p.n}` : fait ? `${fait.score} points, ${mmss(fait.temps || 0)}` : `Grille ${v.n} × ${v.n}`;
    b.className = "niv"; b.disabled = !ok;
    b.style.setProperty("--r", COULEURS[[6, 5, 4, 0, 3, 7][i % 6]][1]);
    b.innerHTML = `${dessinerChat(i, ok ? (fait ? "content" : "") : "dodo")}<span><b></b><small></small></span><span class="etoiles"></span>`;
    b.querySelector("b").textContent = v.nom; b.querySelector("small").textContent = info;
    if (ok) b.querySelector(".etoiles").innerHTML = [1, 2, 3].map(k => ETOILE.replace("<svg", `<svg class="${fait && fait.etoiles >= k ? "oui" : ""}"`)).join("");
    b.setAttribute("aria-label", `${v.nom}. ${info}.${fait ? ` ${fait.etoiles} étoiles sur 3.` : ""}`);
    b.onclick = () => ouvrirNiveau(v);
    return b;
  }));
  $("total").textContent = total ? `${total} points` : "";
  scrollTo(0, 0);
}
$("retour").onclick = menu;
$("evo").onclick = ouvrirEvo;
for (const id of ["btnRegles", "aideJeu"]) $(id).onclick = () => $("dRegles").showModal();
for (const b of document.querySelectorAll("[data-ferme]")) b.onclick = () => b.closest("dialog").close();

/* Bouton Retour d'Android et touche Échap : ferme la fenêtre, sinon revient aux niveaux. Renvoie false s'il n'y a plus rien à fermer. */
window.retourAppli = () => {
  const d = document.querySelector("dialog[open]");
  if (d) { d.close(); if (d.id === "dGagne") menu(); return true; }
  if (!$("jeu").hidden) { menu(); return true; }
  return false;
};
addEventListener("keydown", e => { if (e.key === "Escape" && !document.querySelector("dialog[open]")) window.retourAppli(); });

/* ---------- démarrage ---------- */
document.querySelector(".tailles").innerHTML = [10, 16, 24, 34].map(t => `<i style="width:${t}px;height:${t}px"></i>`).join("");
$("mChatIcone").innerHTML = dessinerChat(0);
$("exemple").innerHTML = [..."AABBCABBCCDBCDDD"].map((l, i) => `<i style="--r:${COULEURS[{ A: 0, B: 5, C: 4, D: 6 }[l]][1]}">${[1, 7, 8, 14].includes(i) ? dessinerChat({ A: 0, B: 1, C: 9, D: 2 }[l]) : ""}</i>`).join("");
$("version").textContent = "Version " + VERSION;
menu();
if (!S.vuRegles) { S.vuRegles = true; sauver(); $("dRegles").showModal(); }

/* ---------- installation (PWA) ---------- */
let invite = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); invite = e; $("btnInstaller").hidden = false; });
addEventListener("appinstalled", () => { $("btnInstaller").hidden = true; });
$("btnInstaller").onclick = async () => { if (!invite) return; invite.prompt(); await invite.userChoice; invite = null; $("btnInstaller").hidden = true; };
if (document.querySelector('link[rel="manifest"]') && "serviceWorker" in navigator && /^https?:$/.test(location.protocol))
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

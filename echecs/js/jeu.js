/* ÉCHECS D'IVOIRE — déroulement de la partie et interface. Règles et adversaire : moteur.js. Scène : vue3d.js. */
{
"use strict";
const VERSION = "1.0.1", CLE = "echecs-ivoire-v1";
const $ = id => document.getElementById(id), M = fabriquerMoteur(), NIV = M.NIVEAUX.map(n => n.nom), VALEUR = [0, 1, 3, 3, 5, 9, 0];
const image = (code, extra = "") => `<span class="piece" ${extra} style="--cx:${(code & 7) - 1};--cy:${code >> 3}"></span>`;

let S = { partie: null, options: { coups: true, sons: true, retourne: false, leger: false }, choix: {}, stats: {} };
try { const s = JSON.parse(localStorage.getItem(CLE) || "{}"); S = { ...S, ...s, options: { ...S.options, ...s.options } }; } catch (e) { /* stockage absent */ }
const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) { /* idem */ } };

let P = null, fiches = [], vu = -1, choix = -1, indice = [], pense = 0, dernier = 0, attente = null;
/* fiches[k] : position après k coups { plateau, san, uci, prises:[blancs, noirs], echec } ; vu : position affichée */

/* ---------- l'adversaire réfléchit dans un « worker » pour ne pas figer l'image ---------- */
let worker = null, demandes = new Map(), numero = 0;
try {
  worker = new Worker(URL.createObjectURL(new Blob([`const M=(${fabriquerMoteur})();onmessage=e=>{const d=e.data;M.charger();for(const u of d.coups)M.jouer(M.deUci(u));const r=d.indice?M.reflechir({temps:d.temps}):M.choisir(d.niveau,d.max);postMessage({id:d.id,coup:r&&M.uci(r.coup),note:r&&r.note})}`], { type: "text/javascript" })));
  worker.onmessage = e => { demandes.get(e.data.id)?.(e.data); demandes.delete(e.data.id); };
  worker.onerror = () => { worker = null; const l = [...demandes.values()]; demandes.clear(); l.forEach(f => f(null)); };
} catch (e) { worker = null; }
function demander(d) {
  const local = () => { const r = d.indice ? M.reflechir({ temps: Math.min(700, d.temps) }) : M.choisir(d.niveau, Math.min(900, d.max)); return { coup: r && M.uci(r.coup), note: r && r.note }; };
  return new Promise(ok => { if (worker) { const id = ++numero; demandes.set(id, r => ok(r || local())); worker.postMessage({ ...d, id, coups: P.coups }); } else setTimeout(() => ok(local()), 60); });
}

/* ---------- sons : petits chocs de bois, fabriqués à la volée ---------- */
let audio = null;
addEventListener("pointerdown", () => { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) { audio = null; } }, { passive: true });
function toc(force = 1, aigu = 1, retard = 0) {
  if (!audio || !S.options.sons || audio.state !== "running") return; const t = audio.currentTime + retard, b = audio.createBuffer(1, audio.sampleRate * .09, audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audio.sampleRate * .008));
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); s.buffer = b; f.type = "bandpass"; f.frequency.value = 900 * aigu; f.Q.value = 1.1; g.gain.value = .9 * force; s.connect(f).connect(g).connect(audio.destination); s.start(t);
  const o = audio.createOscillator(), h = audio.createGain(); o.frequency.setValueAtTime(230 * aigu, t); o.frequency.exponentialRampToValueAtTime(120 * aigu, t + .08); h.gain.setValueAtTime(.30 * force, t); h.gain.exponentialRampToValueAtTime(.001, t + .11); o.connect(h).connect(audio.destination); o.start(t); o.stop(t + .12);
}
function cloche(n) { if (!audio || !S.options.sons || audio.state !== "running") return; n.forEach((f, i) => { const t = audio.currentTime + i * .13, o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .7); }); }

/* ---------- vue ---------- */
const direct = () => vu === fiches.length - 1, humain = c => P.mode === "deux" || c === P.camp, monTour = () => P && !P.fin && direct() && !pense && humain(M.trait);
const jouables = l => l.filter(c => mienne(c) && coupsDe(c).length);
const mienne = c => { const p = M.plateau[c]; return p && p >> 3 === M.trait; };
const V = creerVue($("scene"), {
  saisir: l => P && monTour() ? (l.includes(choix) ? choix : jouables(l)[0] ?? -1) : -1,
  prendre: c => { choisir(c); },
  lacher: (a, b) => tenter(a, b),
  toucher: ({ sol, pieces }) => {
    if (document.body.classList.contains("intro") || !P || !monTour()) return;
    if (choix >= 0) { const buts = coupsDe(choix).map(m => m >> 6 & 63), c = [...pieces.filter(c => !mienne(c)), sol].find(c => buts.includes(c)); if (c !== undefined) return void tenter(choix, c); }
    const l = jouables(pieces), i = l.indexOf(choix); choisir(i < 0 ? l[0] ?? -1 : l.length > 1 ? l[(i + 1) % l.length] : -1);   // un second toucher passe à la pièce de derrière, ou annule le choix
  },
  pose: petite => { if (!petite) toc(1); else toc(.5, 1.3); }
});
if (!V) { document.body.innerHTML = "<p style='padding:40px;font-size:20px'>Ce navigateur ne peut pas afficher la 3D (WebGL est désactivé ou absent). Essaie avec Chrome, Edge ou Safari à jour.</p>"; throw new Error("WebGL absent"); }
if (S.options.leger) V.qualite(1);
const large = matchMedia("(min-width:900px)");
function marges() {
  if (document.body.classList.contains("intro")) return V.marges(innerHeight * .22, 0, innerHeight * .16, 0);
  if (large.matches) return V.marges(10, 350, 10, 0);
  if (innerWidth > innerHeight * 1.2) return V.marges(4, 10, 62, 150);
  V.marges($("jHaut").offsetHeight + 4, 0, innerHeight - $("jBas").getBoundingClientRect().top + 8, 0);
}
addEventListener("resize", () => requestAnimationFrame(marges)); large.addEventListener("change", marges);

const coupsDe = c => M.legaux().filter(m => (m & 63) === c);
function choisir(c) { choix = c; indice = []; marquer(); }
function marquer() {
  const f = fiches[vu], u = f?.uci, n = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 8;
  V.marquer({ choix, coups: choix >= 0 && S.options.coups ? coupsDe(choix).map(m => [m >> 6 & 63, !!M.plateau[m >> 6 & 63] || m >> 15 === 2]) : [], dernier: u ? [n(u), n(u.slice(2))] : [], echec: f ? f.echec : -1, indice });
}
function afficher(anime = true) {
  const f = fiches[vu]; V.synchro([...f.plateau], f.prises, anime); marquer();
  const bas = vueDuBas(), a = [0, 0]; f.plateau.forEach(p => { if (p) a[p >> 3] += VALEUR[p & 7]; });
  for (const [id, c] of [["jBas", bas], ["jHaut", 1 - bas]]) {
    const j = $(id), l = f.prises[c].slice().sort((x, y) => (x & 7) - (y & 7)), d = a[c] - a[1 - c];
    j.querySelector(".pion").innerHTML = image(6 + 8 * c); j.querySelector(".nom").textContent = P.mode === "deux" ? (c ? "Ivoire fumé (noirs)" : "Ivoire clair (blancs)") : c === P.camp ? "Toi" : `Ordinateur, ${NIV[P.niveau].toLowerCase()}`;
    j.querySelector(".pris").innerHTML = l.map(x => image(x)).join("") + (d > 0 ? `<i>+${d}</i>` : ""); j.classList.toggle("actif", !P.fin && M.trait === c); j.querySelector(".pendule").hidden = !P.temps;
  }
  $("annuler").disabled = P.mode === "ia" && P.camp === 1 ? P.coups.length < 2 : !P.coups.length; $("indice").disabled = !monTour();
  lister(); pendules();
}
const vueDuBas = () => P.mode === "ia" ? P.camp : S.options.retourne ? (P.fin ? P.basFin ?? 0 : M.trait) : 0;
function dire(t, vif) { $("message").textContent = t; $("message").classList.toggle("vif", !!vif); }
function annoncer() {
  if (!direct()) { const f = fiches[vu]; $("message").classList.remove("vif"); $("message").innerHTML = `${vu ? `Position après ${numeroDe(vu)}${f.san}` : "Position de départ"} <button id="revenir">Revenir</button>`; $("revenir").onclick = () => aller(fiches.length - 1); return; }
  if (P.fin) return dire(P.fin.titre); if (pense) return dire("L'ordinateur réfléchit"); const e = fiches[vu].echec >= 0;
  if (e) return dire(P.mode === "ia" ? "Échec à ton roi" : `Échec au roi ${M.trait ? "fumé" : "clair"}`, true);
  dire(P.mode === "deux" ? `Trait aux ${M.trait ? "noirs" : "blancs"}` : P.coups.length < 2 ? "À toi de jouer" : "");
}
const numeroDe = k => `${Math.ceil(k / 2)}${k % 2 ? ". " : "… "}`;

/* ---------- partie ---------- */
function ficher(uci, san, prise) { const a = fiches[fiches.length - 1], prises = a ? a.prises.map(l => l.slice()) : [[], []]; if (prise) prises[1 - (prise >> 3)].push(prise); fiches.push({ plateau: Uint8Array.from(M.plateau), uci, san, prises, echec: M.echec() ? M.roi(M.trait) : -1 }); }
function executer(m) { const u = M.uci(m), s = M.san(m), b = m >> 6 & 63, x = m >> 15 === 2 ? 1 + (M.trait ? 0 : 8) : M.plateau[b]; M.jouer(m); ficher(u, s, x); }
function charger(p) {
  P = p; S.partie = p; pense = 0; attente = null; choix = -1; indice = []; M.charger(); fiches = []; ficher(); for (const u of p.coups) executer(M.deUci(u)); vu = fiches.length - 1; dernier = performance.now();
  document.body.classList.remove("intro"); marges(); V.orienter(vueDuBas() === 1, true); V.vue("joueur"); afficher(false); annoncer(); sauver(); suite();
}
function nouvelle(c) {
  const [base, inc] = (c.pendule || "").split("+").map(Number), camp = c.camp === "h" ? Math.round(Math.random()) : +c.camp;
  charger({ mode: c.mode, niveau: +c.niveau, camp: c.mode === "deux" ? 0 : camp, coups: [], temps: c.pendule ? [base * 6e4, base * 6e4] : null, inc: (inc || 0) * 1000, fin: null });
}
function tenter(a, b) {                                   // le joueur veut aller de a en b
  if (!monTour()) return false; const l = coupsDe(a).filter(m => (m >> 6 & 63) === b); if (!l.length) return false;
  if (l.length === 1) { jouer(l[0]); return true; }
  const k = M.trait; $("promo").innerHTML = l.map(m => { const t = m >> 12 & 7; return `<button data-m="${m}" aria-label="${["", "", "Cavalier", "Fou", "Tour", "Dame"][t]}">${image(t + 8 * k)}<span>${["", "", "Cavalier", "Fou", "Tour", "Dame"][t]}</span></button>`; }).join("");
  for (const x of $("promo").children) x.onclick = () => { $("dPromo").close(); if (monTour()) jouer(+x.dataset.m); };
  $("dPromo").showModal(); return false;
}
function jouer(m) {
  compter(); const joueur = M.trait; executer(m); P.coups.push(fiches[fiches.length - 1].uci); if (P.temps) P.temps[joueur] += P.inc; vu = fiches.length - 1; choix = -1; indice = [];
  const e = M.etat(); if (e) finir(e); const f = fiches[vu];
  if (P.mode === "deux" && S.options.retourne && !P.fin) V.orienter(M.trait === 1);
  afficher(); annoncer(); if (f.echec >= 0 && !P.fin) setTimeout(() => cloche([660]), 380); sauver(); suite();
}
async function suite() {                                  // au tour de l'ordinateur ?
  if (P.fin || P.mode !== "ia" || M.trait === P.camp) return; const moi = P, jeton = pense = Math.random() + 1, t0 = performance.now(); annoncer(); $("indice").disabled = true;
  const joues = P.coups.join(" "), livre = P.niveau > 1 && P.coups.length < 14 ? OUVERTURES.filter(o => o[1].startsWith(joues + (joues ? " " : "")) && o[1].length > joues.length) : [];
  const r = livre.length ? { coup: livre[Math.floor(Math.random() * livre.length)][1].split(" ")[P.coups.length] } : await demander({ niveau: P.niveau, max: P.temps ? Math.max(60, P.temps[M.trait] / 25 + P.inc * .6) : 1e9 });
  const reste = 650 - (performance.now() - t0); if (reste > 0) await new Promise(k => setTimeout(k, reste));
  if (P !== moi || pense !== jeton || P.fin) return; pense = 0; const m = M.deUci(r.coup) ?? M.legaux()[0]; if (!direct()) vu = fiches.length - 1; jouer(m);
}
const FINS = { pat: ["Pat", "Aucun coup possible, mais le roi n'est pas en échec."], materiel: ["Partie nulle", "Il ne reste plus assez de pièces pour mater."], repetition: ["Partie nulle", "La même position est apparue trois fois."], cinquante: ["Partie nulle", "Cinquante coups sans prise ni coup de pion."] };
function finir(raison) {
  compter(); let gagnant = null, titre, texte; const qui = c => c ? "Les noirs" : "Les blancs", ia = P.mode === "ia";
  if (raison === "mat") gagnant = 1 - M.trait; else if (raison === "abandon") gagnant = ia ? 1 - P.camp : 1 - M.trait; else if (raison === "temps") { gagnant = 1 - M.trait; if (!M.matPossible(gagnant)) { gagnant = null; titre = "Partie nulle"; texte = "Le temps est écoulé, mais l'adversaire n'a plus de quoi mater."; } }
  if (gagnant !== null) { const g = ia && gagnant === P.camp; titre = raison === "mat" ? "Échec et mat" : ia ? (g ? "Tu gagnes" : "Partie perdue") : `${qui(gagnant)} gagnent`; const cause = { mat: ia ? (g ? `Tu bats l'ordinateur, niveau ${NIV[P.niveau].toLowerCase()}` : "L'ordinateur l'emporte") : `${qui(gagnant)} gagnent`, abandon: ia ? "Tu as abandonné" : `${qui(1 - gagnant)} abandonnent`, temps: "Le temps est écoulé" }[raison]; const n = Math.ceil(P.coups.length / 2); texte = `${cause}${n ? `, en ${n} coup${n > 1 ? "s" : ""}` : ""}.`; }
  else if (!titre) [titre, texte] = FINS[raison];
  P.basFin = M.trait; P.fin = { raison, gagnant, titre }; pense = 0; choix = -1;
  if (ia && !P.compte) { P.compte = true; const s = S.stats[P.niveau] ||= [0, 0, 0]; s[gagnant === null ? 1 : gagnant === P.camp ? 0 : 2]++; }
  $("tFin").textContent = titre; $("finTexte").textContent = texte; $("finPiece").innerHTML = image(gagnant === null ? 6 + 8 * M.trait : 6 + 8 * gagnant);
  const moi = P; setTimeout(() => { if (P === moi && P.fin && !document.querySelector("dialog[open]")) $("dFin").showModal(); }, raison === "mat" ? 1500 : 500);
  setTimeout(() => cloche(gagnant === null ? [440, 440] : ia && gagnant !== P.camp ? [440, 349, 262] : [523, 659, 784]), 500); sauver();
}

/* ---------- pendule ---------- */
function compter() { const t = performance.now(), d = t - dernier; dernier = t; if (P?.temps && !P.fin && P.coups.length && !document.hidden && !document.body.classList.contains("intro") && d < 3000) P.temps[M.trait] = Math.max(0, P.temps[M.trait] - d); }
function pendules() { if (!P?.temps) return; const b = vueDuBas(); for (const [id, c] of [["jBas", b], ["jHaut", 1 - b]]) { const e = $(id).querySelector(".pendule"), t = P.temps[c], s = Math.ceil(t / 1000); e.textContent = t < 1e4 && t > 0 ? (t / 1000).toFixed(1).replace(".", ",") : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; e.classList.toggle("court", t < 2e4); } }
setInterval(() => { if (!P) return; compter(); if (!P.temps || P.fin) return; pendules(); if (P.temps[M.trait] <= 0) { finir("temps"); vu = fiches.length - 1; afficher(); annoncer(); } }, 100);
setInterval(() => { if (P && !P.fin) sauver(); }, 5000); addEventListener("pagehide", sauver);

/* ---------- liste des coups, relecture ---------- */
let listees = -1;
function lister() {
  const l = $("coups"), joues = P.coups.join(" ") + " "; let nom = ""; for (const [n, c] of [...DEBUTS, ...OUVERTURES]) { const k = c.split(" "), e = k.length > 6 ? k.slice(0, n.includes(",") || n.includes("Gambit") ? Math.min(10, k.length) : 6).join(" ") : c; if (joues.startsWith(e + " ")) nom = n; }
  $("ouverture").textContent = nom || "Coups";
  l.innerHTML = fiches.length < 2 ? `<li class="vide">Les coups joués s'inscriront ici.</li>` : Array.from({ length: Math.ceil((fiches.length - 1) / 2) }, (_, i) => `<li><span>${i + 1}.</span>${[1, 2].map(k => fiches[i * 2 + k] ? `<button data-k="${i * 2 + k}" class="${vu === i * 2 + k ? "ici" : ""}">${fiches[i * 2 + k].san}</button>` : "").join("")}</li>`).join("");
  const ici = l.querySelector(".ici"); if (ici) { const a = ici.offsetTop - l.offsetTop; if (a < l.scrollTop || a > l.scrollTop + l.clientHeight - 44) l.scrollTop = a - l.clientHeight / 2; }
}
function aller(k) { if (!P) return; k = Math.max(0, Math.min(fiches.length - 1, k)); if (k === vu) return; const pas = Math.abs(k - vu) === 1; vu = k; choix = -1; indice = []; afficher(pas || true); annoncer(); }
$("coups").onclick = e => { const k = e.target.dataset.k; if (k) aller(+k); };
/* pas d'envoi de formulaire : il est bloqué quand le jeu tourne dans un cadre isolé */
const jouerSaisie = () => {
  const t = $("champ").value.trim(); if (!t) return; if (!direct()) aller(fiches.length - 1); if (!monTour()) return dire("Ce n'est pas à toi de jouer.", true);
  const net = s => s.replace(/[+#=x\s-]/g, "").replace(/0/g, "O").toLowerCase(), l = M.legaux(), m = l.find(m => M.uci(m) === t.toLowerCase() || M.san(m) === t) ?? l.find(m => net(M.san(m)) === net(t)) ?? l.find(m => M.uci(m) === t.toLowerCase() + "q");
  if (m === undefined) return dire(`« ${t} » n'est pas un coup possible ici.`, true); $("champ").value = ""; jouer(m);
};
$("jouerSaisie").onclick = jouerSaisie; $("champ").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); jouerSaisie(); } };
$("saisie").onsubmit = $("fNouvelle").onsubmit = e => e.preventDefault();
function pgn() {
  const N = fabriquerMoteur(), d = new Date(), r = !P.fin ? "*" : P.fin.gagnant === null ? "1/2-1/2" : P.fin.gagnant ? "0-1" : "1-0", nom = c => P.mode === "deux" ? "Joueur" : c === P.camp ? "Joueur" : `Ordinateur (${NIV[P.niveau]})`; let s = "";
  P.coups.forEach((u, i) => { const m = N.deUci(u); s += (i % 2 ? "" : `${i / 2 + 1}. `) + N.san(m, " NBRQK") + " "; N.jouer(m); });
  return `[Event "Échecs d'Ivoire"]\n[Date "${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}"]\n[White "${nom(0)}"]\n[Black "${nom(1)}"]\n[Result "${r}"]\n\n${s}${r}`;
}
$("copier").onclick = async () => {
  const t = pgn(); let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select(); try { ok = document.execCommand("copy"); } catch (x) { ok = false; } a.remove(); }
  $("copier").textContent = ok ? "Partie copiée" : "La copie n'a pas marché"; setTimeout(() => $("copier").textContent = "Copier la partie (PGN)", 2200);
};

/* ---------- boutons ---------- */
$("annuler").onclick = () => {
  if (!P?.coups.length) return; compter(); let n = 1; if (P.mode === "ia" && M.trait === P.camp && !(P.fin && P.fin.raison === "mat" && M.trait !== P.camp)) n = 2; n = Math.min(n, P.coups.length); if (P.mode === "ia" && P.camp === 1 && P.coups.length - n < 1) return;
  pense = 0; P.fin = null; for (let i = 0; i < n; i++) { M.annuler(); fiches.pop(); P.coups.pop(); } vu = fiches.length - 1; choix = -1; indice = [];
  if (P.temps && P.temps[M.trait] <= 0) P.temps[M.trait] = 6e4; if (P.mode === "deux" && S.options.retourne) V.orienter(M.trait === 1); afficher(); annoncer(); sauver(); suite();
};
$("indice").onclick = async () => {
  if (!monTour()) return; const moi = P, k = P.coups.length; $("indice").disabled = true; dire("Je cherche un bon coup"); const r = await demander({ indice: true, temps: 1200 });
  if (P !== moi || P.coups.length !== k || !direct() || P.fin) return; $("indice").disabled = false; const m = M.deUci(r.coup); choix = -1; indice = [m & 63, m >> 6 & 63]; marquer(); dire(`Indice : ${M.san(m)}`);
};
const VUES = ["joueur", "haut", "ras"]; let nVue = 0;
$("vue").onclick = () => { nVue = (nVue + 1) % 3; V.vue(VUES[nVue]); };
$("liste").onclick = () => document.body.classList.add("feuille"); $("fermeCoups").onclick = () => document.body.classList.remove("feuille");
$("menu").onclick = () => {
  $("mAbandon").disabled = !P || !!P.fin || !P.coups.length; const l = Object.entries(S.stats).map(([k, s]) => `${NIV[k]} : ${s[0]} gagnée${s[0] > 1 ? "s" : ""}, ${s[1]} nulle${s[1] > 1 ? "s" : ""}, ${s[2]} perdue${s[2] > 1 ? "s" : ""}`); $("stats").innerHTML = l.join("<br>"); $("dMenu").showModal();
};
for (const [id, k] of [["oCoups", "coups"], ["oSons", "sons"], ["oRetourne", "retourne"], ["oLeger", "leger"]]) { $(id).checked = S.options[k]; $(id).onchange = e => { S.options[k] = e.target.checked; sauver(); if (k === "leger") V.qualite(S.options.leger ? 1 : Math.min(devicePixelRatio || 1, 2)); if (P) { if (k === "retourne") V.orienter(vueDuBas() === 1); afficher(false); } }; }
const F = $("fNouvelle"); $("niveaux").innerHTML = NIV.map((n, i) => `<label><input type="radio" name="niveau" value="${i}" ${i === 1 ? "checked" : ""}><span>${n}</span></label>`).join("");
for (const k in S.choix) if (F.elements[k]) F.elements[k].value = S.choix[k]; const mode = () => { F.dataset.mode = F.elements.mode.value; }; F.onchange = mode; mode();
const ouvrirNouvelle = () => { for (const d of document.querySelectorAll("dialog[open]")) d.close(); $("dNouvelle").showModal(); };
$("commencer").onclick = () => { $("dNouvelle").close(); S.choix = Object.fromEntries(["mode", "niveau", "camp", "pendule"].map(k => [k, F.elements[k].value])); nVue = 0; nouvelle(S.choix); };
$("btnJouer").onclick = $("mNouvelle").onclick = ouvrirNouvelle; $("btnReprendre").onclick = () => charger(S.partie);
$("mAbandon").onclick = () => { $("dMenu").close(); finir("abandon"); vu = fiches.length - 1; afficher(); annoncer(); };
$("finRejouer").onclick = () => { $("dFin").close(); nouvelle({ mode: P.mode, niveau: P.niveau, camp: P.camp, pendule: P.temps ? S.choix.pendule : "" }); };
$("finRevoir").onclick = () => { $("dFin").close(); document.body.classList.add("feuille"); aller(0); };
for (const b of document.querySelectorAll("[data-ferme]")) b.onclick = () => b.closest("dialog").close();
addEventListener("keydown", e => { if (!P || document.querySelector("dialog[open]") || e.target.matches("input")) return; if (e.key === "ArrowLeft") aller(vu - 1); else if (e.key === "ArrowRight") aller(vu + 1); else if (e.key === "Escape") window.retourAppli(); });

/* bouton Retour d'Android : ferme ce qui est ouvert, puis revient à l'accueil. Renvoie false s'il n'y a plus rien à fermer. */
window.retourAppli = () => {
  const d = document.querySelector("dialog[open]"); if (d) { d.close(); return true; } if (document.body.classList.contains("feuille")) { document.body.classList.remove("feuille"); return true; }
  if (!document.body.classList.contains("intro")) { accueil(); return true; } return false;
};

/* ---------- accueil ---------- */
function accueil() {
  for (const d of document.querySelectorAll("dialog[open]")) d.close(); if (P) sauver(); P = null; pense = 0; document.body.classList.remove("feuille"); document.body.classList.add("intro");
  $("btnReprendre").hidden = !(S.partie && !S.partie.fin && S.partie.coups.length); M.charger(); const b = [...M.plateau]; b[28] = 1; b[12] = 0; b[21] = 2; b[6] = 0; b[36] = 9; b[52] = 0; b[42] = 10; b[57] = 0;
  V.orienter(false, true); V.synchro(b, [[], []], false); V.marquer({}); marges(); V.vue("ras", true); nVue = 0;
}
$("mAccueil").onclick = $("finAccueil").onclick = accueil; $("version").textContent = "Version " + VERSION; accueil();

if (document.querySelector('link[rel="manifest"]') && "serviceWorker" in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register("sw.js").catch(() => {});
}

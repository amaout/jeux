/* ÉCHECS D'IVOIRE — règles complètes et adversaire. Tout est dans une seule fonction pour pouvoir tourner aussi dans un « worker ».
   Cases 0 (a1) à 63 (h8). Pièces : 1 pion, 2 cavalier, 3 fou, 4 tour, 5 dame, 6 roi ; +8 pour les noirs.
   Coup : départ | arrivée<<6 | promotion<<12 | genre<<15 (1 roque, 2 en passant, 3 double pas). */
function fabriquerMoteur() {
  "use strict";
  const DEPART = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", L = " PNBRQK  pnbrqk";
  const B = new Uint8Array(64), rois = [4, 60]; let trait = 0, roque = 0, ep = -1, demi = 0, num = 1, hB = 0, hH = 0, pile = [];

  /* ---------- tables de déplacements ---------- */
  const DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]], RAYS = [], SAUT = [], ROI = [], PION = [[], []];
  for (let c = 0; c < 64; c++) {
    const f = c & 7, r = c >> 3, ok = (a, b) => a >= 0 && a < 8 && b >= 0 && b < 8;
    RAYS[c] = DIRS.map(([dr, df]) => { const l = []; let a = f + df, b = r + dr; while (ok(a, b)) { l.push(b * 8 + a); a += df; b += dr; } return l; });
    SAUT[c] = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].filter(([a, b]) => ok(f + a, r + b)).map(([a, b]) => (r + b) * 8 + f + a);
    ROI[c] = RAYS[c].filter(l => l.length).map(l => l[0]);
    for (const k of [0, 1]) PION[k][c] = [-1, 1].filter(d => ok(f + d, r + (k ? -1 : 1))).map(d => (r + (k ? -1 : 1)) * 8 + f + d);
  }
  const DROITS = new Uint8Array(64).fill(15); DROITS[0] = 13; DROITS[7] = 14; DROITS[4] = 12; DROITS[56] = 7; DROITS[63] = 11; DROITS[60] = 3;   // 1 K, 2 Q, 4 k, 8 q

  /* ---------- évaluation : valeurs et cases (tables « PeSTO » de R. Friederich), milieu et fin de partie ---------- */
  const VM = [0, 82, 337, 365, 477, 1025, 0], VF = [0, 94, 281, 297, 512, 936, 0], PH = [0, 0, 1, 1, 2, 4, 0], TM = [0,
    "0,0,0,0,0,0,0,0,98,134,61,95,68,126,34,-11,-6,7,26,31,65,56,25,-20,-14,13,6,21,23,12,17,-23,-27,-2,-5,12,17,6,10,-25,-26,-4,-4,-10,3,3,33,-12,-35,-1,-20,-23,-15,24,38,-22,0,0,0,0,0,0,0,0",
    "-167,-89,-34,-49,61,-97,-15,-107,-73,-41,72,36,23,62,7,-17,-47,60,37,65,84,129,73,44,-9,17,19,53,37,69,18,22,-13,4,16,13,28,19,21,-8,-23,-9,12,10,19,17,25,-16,-29,-53,-12,-3,-1,18,-14,-19,-105,-21,-58,-33,-17,-28,-19,-23",
    "-29,4,-82,-37,-25,-42,7,-8,-26,16,-18,-13,30,59,18,-47,-16,37,43,40,35,50,37,-2,-4,5,19,50,37,37,7,-2,-6,13,13,26,34,12,10,4,0,15,15,15,14,27,18,10,4,15,16,0,7,21,33,1,-33,-3,-14,-21,-13,-12,-39,-21",
    "32,42,32,51,63,9,31,43,27,32,58,62,80,67,26,44,-5,19,26,36,17,45,61,16,-24,-11,7,26,24,35,-8,-20,-36,-26,-12,-1,9,-7,6,-23,-45,-25,-16,-17,3,0,-5,-33,-44,-16,-20,-9,-1,11,-6,-71,-19,-13,1,17,16,7,-37,-26",
    "-28,0,29,12,59,44,43,45,-24,-39,-5,1,-16,57,28,54,-13,-17,7,8,29,56,47,57,-27,-27,-16,-16,-1,17,-2,1,-9,-26,-9,-10,-2,-4,3,-3,-14,2,-11,-2,-5,2,14,5,-35,-8,11,2,8,15,-3,1,-1,-18,-9,10,-15,-25,-31,-50",
    "-65,23,16,-15,-56,-34,2,13,29,-1,-20,-7,-8,-4,-38,-29,-9,24,2,-16,-20,6,22,-22,-17,-20,-12,-27,-30,-25,-14,-36,-49,-1,-27,-39,-46,-44,-33,-51,-14,-14,-22,-46,-44,-30,-15,-27,1,7,-8,-64,-43,-16,9,8,-15,36,12,-54,8,-28,24,14"], TF = [0,
    "0,0,0,0,0,0,0,0,178,173,158,134,147,132,165,187,94,100,85,67,56,53,82,84,32,24,13,5,-2,4,17,17,13,9,-3,-7,-7,-8,3,-1,4,7,-6,1,0,-5,-1,-8,13,8,8,10,13,0,2,-7,0,0,0,0,0,0,0,0",
    "-58,-38,-13,-28,-31,-27,-63,-99,-25,-8,-25,-2,-9,-25,-24,-52,-24,-20,10,9,-1,-9,-19,-41,-17,3,22,22,22,11,8,-18,-18,-6,16,25,16,17,4,-18,-23,-3,-1,15,10,-3,-20,-22,-42,-20,-10,-5,-2,-20,-23,-44,-29,-51,-23,-15,-22,-18,-50,-64",
    "-14,-21,-11,-8,-7,-9,-17,-24,-8,-4,7,-12,-3,-13,-4,-14,2,-8,0,-1,-2,6,0,4,-3,9,12,9,14,10,3,2,-6,3,13,19,7,10,-3,-9,-12,-3,8,10,13,3,-7,-15,-14,-18,-7,-1,4,-9,-15,-27,-23,-9,-23,-5,-9,-16,-5,-17",
    "13,10,18,15,12,12,8,5,11,13,13,11,-3,3,8,3,7,7,7,5,4,-3,-5,-3,4,3,13,1,2,1,-1,2,3,5,8,4,-5,-6,-8,-11,-4,0,-5,-1,-7,-12,-8,-16,-6,-6,0,2,-9,-9,-11,-3,-9,2,3,-1,-5,-13,4,-20",
    "-9,22,22,27,27,19,10,20,-17,20,32,41,58,25,30,0,-20,6,9,49,47,35,19,9,3,22,24,45,57,40,57,36,-18,28,19,47,31,34,39,23,-16,-27,15,6,9,17,10,5,-22,-23,-30,-16,-16,-23,-36,-32,-33,-28,-22,-43,-5,-32,-20,-41",
    "-74,-35,-18,-18,-11,15,4,-17,-12,17,14,17,17,38,23,11,10,17,23,15,20,45,44,13,-8,22,24,27,26,33,26,3,-18,-4,21,24,27,23,9,-11,-19,-3,11,21,23,16,7,-9,-27,-11,4,13,14,4,-5,-17,-53,-34,-21,-11,-28,-14,-24,-43"];
  const SM = [], SF = [];
  for (let p = 1; p < 7; p++) { const a = TM[p].split(",").map(Number), b = TF[p].split(",").map(Number); for (const k of [0, 1]) { SM[p + 8 * k] = new Int16Array(64); SF[p + 8 * k] = new Int16Array(64); for (let c = 0; c < 64; c++) { const i = k ? c : c ^ 56; SM[p + 8 * k][c] = (VM[p] + a[i]) * (k ? -1 : 1); SF[p + 8 * k][c] = (VF[p] + b[i]) * (k ? -1 : 1); } } }
  let sm = 0, sf = 0, phase = 0;

  /* ---------- empreintes (Zobrist) ---------- */
  let g = 0x2F6E2B1; const alea = () => { g ^= g << 13; g ^= g >>> 17; g ^= g << 5; return g | 0; };
  const ZB = [], ZH = []; for (let i = 0; i < 16; i++) { ZB[i] = Int32Array.from({ length: 64 }, alea); ZH[i] = Int32Array.from({ length: 64 }, alea); }
  const ZTb = alea(), ZTh = alea(), ZRb = Int32Array.from({ length: 16 }, alea), ZRh = Int32Array.from({ length: 16 }, alea), ZEb = Int32Array.from({ length: 65 }, alea), ZEh = Int32Array.from({ length: 65 }, alea);

  const met = (p, c) => { B[c] = p; sm += SM[p][c]; sf += SF[p][c]; phase += PH[p & 7]; hB ^= ZB[p][c]; hH ^= ZH[p][c]; };
  const ote = c => { const p = B[c]; B[c] = 0; sm -= SM[p][c]; sf -= SF[p][c]; phase -= PH[p & 7]; hB ^= ZB[p][c]; hH ^= ZH[p][c]; return p; };

  function charger(fen = DEPART) {
    const [pos, t, ro, e, d, n] = fen.trim().split(/\s+/); B.fill(0); sm = sf = phase = hB = hH = 0; pile = [];
    pos.split("/").forEach((l, i) => { let f = 0; for (const x of l) { if (x >= "1" && x <= "8") f += +x; else { const p = L.indexOf(x), c = (7 - i) * 8 + f++; met(p, c); if ((p & 7) === 6) rois[p >> 3] = c; } } });
    trait = t === "b" ? 1 : 0; roque = [..."KQkq"].reduce((s, x, i) => s | (ro || "").includes(x) << i, 0); ep = e && e !== "-" ? nomCase(e) : -1; demi = +d || 0; num = +n || 1;
    if (trait) { hB ^= ZTb; hH ^= ZTh; } hB ^= ZRb[roque] ^ ZEb[ep + 1]; hH ^= ZRh[roque] ^ ZEh[ep + 1];
  }
  const nomCase = s => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 8, ecrisCase = c => "abcdefgh"[c & 7] + ((c >> 3) + 1);
  function fen() {
    const l = []; for (let r = 7; r >= 0; r--) { let s = "", v = 0; for (let f = 0; f < 8; f++) { const p = B[r * 8 + f]; if (p) { s += (v || "") + L[p]; v = 0; } else v++; } l.push(s + (v || "")); }
    return `${l.join("/")} ${trait ? "b" : "w"} ${[..."KQkq"].filter((x, i) => roque >> i & 1).join("") || "-"} ${ep < 0 ? "-" : ecrisCase(ep)} ${demi} ${num}`;
  }

  /* ---------- attaques, coups ---------- */
  function attaquee(c, par) {                             // la case c est-elle attaquée par le camp `par` ?
    const k = par << 3;
    for (const x of PION[par ^ 1][c]) if (B[x] === 1 + k) return true;
    for (const x of SAUT[c]) if (B[x] === 2 + k) return true;
    for (const x of ROI[c]) if (B[x] === 6 + k) return true;
    const R = RAYS[c]; for (let d = 0; d < 8; d++) { const l = R[d]; for (let i = 0; i < l.length; i++) { const p = B[l[i]]; if (p) { if (p === 5 + k || p === (d < 4 ? 3 : 4) + k) return true; break; } } }
    return false;
  }
  const echec = () => attaquee(rois[trait], trait ^ 1);
  function pseudo(prises) {                               // coups avant vérification du roi
    const o = [], moi = trait << 3;
    for (let c = 0; c < 64; c++) {
      const p = B[c]; if (!p || (p & 8) !== moi) continue; const t = p & 7;
      if (t === 1) {
        const s = trait ? -8 : 8, prom = (c >> 3) === (trait ? 1 : 6), ajoute = (a, q) => { if (prom) for (const x of prises ? [5] : [5, 4, 3, 2]) o.push(c | a << 6 | x << 12); else o.push(c | a << 6 | q); };
        if (!B[c + s] && (!prises || prom)) { ajoute(c + s, 0); if (!prises && (c >> 3) === (trait ? 6 : 1) && !B[c + 2 * s]) o.push(c | c + 2 * s << 6 | 3 << 15); }
        for (const a of PION[trait][c]) if (B[a] ? (B[a] & 8) !== moi : false) ajoute(a, 0); else if (a === ep) o.push(c | a << 6 | 2 << 15);
      } else if (t === 2 || t === 6) {
        for (const a of t === 2 ? SAUT[c] : ROI[c]) { const x = B[a]; if (x ? (x & 8) !== moi : !prises) o.push(c | a << 6); }
        if (t === 6 && !prises && roque >> trait * 2 & 3 && !echec()) {
          if (roque >> trait * 2 & 1 && !B[c + 1] && !B[c + 2] && !attaquee(c + 1, trait ^ 1)) o.push(c | c + 2 << 6 | 1 << 15);
          if (roque >> trait * 2 & 2 && !B[c - 1] && !B[c - 2] && !B[c - 3] && !attaquee(c - 1, trait ^ 1)) o.push(c | c - 2 << 6 | 1 << 15);
        }
      } else { const R = RAYS[c]; for (let d = t === 4 ? 4 : 0; d < (t === 3 ? 4 : 8); d++) for (const a of R[d]) { const x = B[a]; if (x) { if ((x & 8) !== moi) o.push(c | a << 6); break; } if (!prises) o.push(c | a << 6); } }
    }
    return o;
  }
  function jouer(m) {                                     // renvoie false (et annule) si le roi reste en prise
    const a = m & 63, b = m >> 6 & 63, pr = m >> 12 & 7, q = m >> 15; pile.push(m, 0, roque, ep, demi, hB, hH); const ip = pile.length - 6;
    const p = ote(a); let x = 0; if (B[b]) x = ote(b); else if (q === 2) x = ote(b + (trait ? 8 : -8)); pile[ip] = x;
    met(pr ? pr + (trait << 3) : p, b); if ((p & 7) === 6) rois[trait] = b;
    if (q === 1) { const t = b > a; met(ote(t ? b + 1 : b - 2), t ? b - 1 : b + 1); }
    hB ^= ZRb[roque] ^ ZEb[ep + 1]; hH ^= ZRh[roque] ^ ZEh[ep + 1];
    roque &= DROITS[a] & DROITS[b]; ep = -1;
    if (q === 3) for (const c of PION[trait][(a + b) >> 1 ^ 0].length ? [(a + b) >> 1] : []) { for (const v of [b - 1, b + 1]) if (v >> 3 === b >> 3 && B[v] === 1 + (trait ? 0 : 8)) ep = c; }
    hB ^= ZRb[roque] ^ ZEb[ep + 1] ^ ZTb; hH ^= ZRh[roque] ^ ZEh[ep + 1] ^ ZTh;
    demi = x || (p & 7) === 1 ? 0 : demi + 1; if (trait) num++; trait ^= 1;
    if (attaquee(rois[trait ^ 1], trait)) { annuler(); return false; } return true;
  }
  function annuler() {
    const kH = pile.pop(), kB = pile.pop(); demi = pile.pop(); ep = pile.pop(); roque = pile.pop(); const x = pile.pop(), m = pile.pop();
    trait ^= 1; if (trait) num--; const a = m & 63, b = m >> 6 & 63, q = m >> 15; let p = ote(b); if (m >> 12 & 7) p = 1 + (trait << 3);
    met(p, a); if ((p & 7) === 6) rois[trait] = a; if (x) met(x, q === 2 ? b + (trait ? 8 : -8) : b);
    if (q === 1) { const t = b > a; met(ote(t ? b - 1 : b + 1), t ? b + 1 : b - 2); } hB = kB; hH = kH; return m;
  }
  const passer = () => { pile.push(0, 0, roque, ep, demi, hB, hH); hB ^= ZEb[ep + 1] ^ ZEb[0] ^ ZTb; hH ^= ZEh[ep + 1] ^ ZEh[0] ^ ZTh; ep = -1; demi++; trait ^= 1; };
  const reprendre = () => { hH = pile.pop(); hB = pile.pop(); demi = pile.pop(); ep = pile.pop(); roque = pile.pop(); pile.length -= 2; trait ^= 1; };
  const legaux = () => pseudo(false).filter(m => jouer(m) && (annuler(), true));
  function repetitions() { let n = 1; for (let i = pile.length - 14, k = 2; i >= 0 && k <= demi; i -= 14, k += 2) if (pile[i + 5] === hB && pile[i + 6] === hH) n++; return n; }
  function insuffisant() {                                // aucun mat possible
    const l = []; for (let c = 0; c < 64; c++) { const t = B[c] & 7; if (t && t !== 6) { if (t !== 2 && t !== 3) return false; l.push([t, (c >> 3) + c & 1]); } }
    return l.length < 2 || l.every(([t, k]) => t === 3 && k === l[0][1]);
  }
  function matPossible(camp) { let mineures = 0; for (let c = 0; c < 64; c++) if (B[c] && B[c] >> 3 === camp) { const t = B[c] & 7; if (t === 1 || t > 3 && t < 6) return true; if (t < 4) mineures++; } return mineures > 1; }
  function etat() {
    if (!legaux().length) return echec() ? "mat" : "pat"; if (insuffisant()) return "materiel"; if (repetitions() >= 3) return "repetition"; if (demi >= 100) return "cinquante"; return "";
  }

  /* ---------- notation ---------- */
  const uci = m => ecrisCase(m & 63) + ecrisCase(m >> 6 & 63) + (["", "", "n", "b", "r", "q"][m >> 12 & 7] || "");
  const deUci = s => legaux().find(m => uci(m) === s);
  function san(m, lettres = " CFTDR") {                   // lettres françaises ; " NBRQK" pour un PGN
    const a = m & 63, b = m >> 6 & 63, p = B[a] & 7, pr = m >> 12 & 7, prise = B[b] || m >> 15 === 2; let s;
    if (m >> 15 === 1) s = b > a ? "O-O" : "O-O-O";
    else if (p === 1) s = (prise ? "abcdefgh"[a & 7] + "x" : "") + ecrisCase(b) + (pr ? "=" + lettres[pr - 1] : "");
    else {
      const j = legaux().filter(x => x !== m && (x >> 6 & 63) === b && B[x & 63] === B[a]); let d = "";
      if (j.length) d = j.every(x => (x & 7) !== (a & 7)) ? "abcdefgh"[a & 7] : j.every(x => (x & 63) >> 3 !== a >> 3) ? (a >> 3) + 1 : ecrisCase(a);
      s = lettres[p - 1] + d + (prise ? "x" : "") + ecrisCase(b);
    }
    jouer(m); if (echec()) s += legaux().length ? "+" : "#"; annuler(); return s;
  }

  /* ---------- évaluation d'une position, vue du camp au trait ---------- */
  const pb = new Int8Array(10), pn = new Int8Array(10);
  function evaluer() {
    let m = sm, f = sf, fb = 0, fn = 0; pb.fill(9); pn.fill(-1); const nb = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], nn = nb.slice();
    for (let c = 8; c < 56; c++) { const p = B[c]; if (p === 1) { const k = (c & 7) + 1; nb[k]++; if (c >> 3 < pb[k]) pb[k] = c >> 3; } else if (p === 9) { const k = (c & 7) + 1; nn[k]++; if (c >> 3 > pn[k]) pn[k] = c >> 3; } }
    for (let c = 0; c < 64; c++) {
      const p = B[c]; if (!p) continue; const k = (c & 7) + 1, r = c >> 3;
      switch (p) {
        case 1: if (pn[k - 1] <= r && pn[k] <= r && pn[k + 1] <= r) { m += r * r; f += r * r * 3; } if (!nb[k - 1] && !nb[k + 1]) { m -= 10; f -= 14; } if (nb[k] > 1) { m -= 5; f -= 12; } break;
        case 9: if (pb[k - 1] >= r && pb[k] >= r && pb[k + 1] >= r) { const q = 7 - r; m -= q * q; f -= q * q * 3; } if (!nn[k - 1] && !nn[k + 1]) { m += 10; f += 14; } if (nn[k] > 1) { m += 5; f += 12; } break;
        case 3: fb++; case 11: { if (p === 11) fn++; let n = 0; const R = RAYS[c]; for (let d = 0; d < 4; d++) for (const x of R[d]) { n++; if (B[x]) break; } n = (n - 6) * 4; if (p === 3) { m += n; f += n; } else { m -= n; f -= n; } break; }
        case 4: case 12: { let n = 0; const R = RAYS[c]; for (let d = 4; d < 8; d++) for (const x of R[d]) { n++; if (B[x]) break; } n = (n - 7) * 2; const o = !nb[k] && !nn[k] ? 22 : !(p === 4 ? nb : nn)[k] ? 11 : 0; if (p === 4) { m += n + o; f += n * 2; } else { m -= n + o; f -= n * 2; } break; }
        case 6: if (r < 2) for (let i = k - 1; i <= k + 1; i++) if (i > 0 && i < 9) m -= pb[i] === 9 ? 18 : pb[i] > 2 ? 8 : 0; break;
        case 14: if (r > 5) for (let i = k - 1; i <= k + 1; i++) if (i > 0 && i < 9) m += pn[i] === -1 ? 18 : pn[i] < 5 ? 8 : 0;
      }
    }
    if (fb > 1) { m += 25; f += 45; } if (fn > 1) { m -= 25; f -= 45; }
    const h = Math.min(24, phase); let v = (m * h + f * (24 - h)) / 24 | 0;
    if (h < 8) {                                          // finale gagnée : pousser le roi adverse au bord et rapprocher le sien
      const g = v > 250 ? 0 : v < -250 ? 1 : -1;
      if (g >= 0) { const a = rois[g ^ 1], b = rois[g], fx = a & 7, rx = a >> 3, bord = Math.max(3 - fx, fx - 4) + Math.max(3 - rx, rx - 4), d = Math.abs(fx - (b & 7)) + Math.abs(rx - (b >> 3)); v += (g ? -1 : 1) * (bord * 9 + (14 - d) * 4); }
    }
    return (trait ? -v : v) + 12;
  }

  /* ---------- recherche : approfondissement progressif, alpha-bêta, table de transpositions ---------- */
  const TAILLE = 1 << 19, tK = new Int32Array(TAILLE), tV = new Int32Array(TAILLE), tM = new Int32Array(TAILLE), tI = new Uint8Array(TAILLE), tP = new Int8Array(TAILLE);
  const tueurs = new Int32Array(256), hist = new Int32Array(16 * 64), MAT = 30000; let noeuds = 0, limite = 0, stop = false;
  const heure = () => (typeof performance !== "undefined" ? performance : Date).now();
  function ordonner(l, tt, ply) {
    const s = l.map(m => { if (m === tt) return 1e9; const x = B[m >> 6 & 63], p = B[m & 63]; if (x || m >> 15 === 2) return 1e7 + VM[x & 7 || 1] * 16 - VM[p & 7]; if (m >> 12 & 7) return 9e6 + (m >> 12 & 7); if (m === tueurs[ply * 2]) return 8e6; if (m === tueurs[ply * 2 + 1]) return 7e6; return hist[p * 64 + (m >> 6 & 63)]; });
    return l.map((m, i) => i).sort((a, b) => s[b] - s[a]).map(i => l[i]);
  }
  function calme(a, b, ply) {
    if (++noeuds % 2048 === 0 && heure() > limite) stop = true; if (stop) return 0;
    const v = evaluer(); if (v >= b || ply > 60) return v; if (v > a) a = v;
    for (const m of ordonner(pseudo(true), 0, 0)) { const x = B[m >> 6 & 63]; if (v + VM[x & 7 || 1] + 180 < a && !(m >> 12 & 7)) continue; if (!jouer(m)) continue; const w = -calme(-b, -a, ply + 1); annuler(); if (stop) return 0; if (w >= b) return w; if (w > a) a = w; }
    return a;
  }
  function chercher(d, a, b, ply, nul) {
    if (ply && (demi >= 100 || repetitions() > 1 || phase < 3 && insuffisant())) return 0;
    const ec = echec(); if (ec) d++; if (d <= 0) return calme(a, b, ply);
    if (++noeuds % 2048 === 0 && heure() > limite) stop = true; if (stop) return 0;
    const i = hB & TAILLE - 1, pv = b - a > 1; let tt = 0;
    if (tK[i] === hH && tI[i]) { tt = tM[i]; let v = tV[i]; if (v > MAT - 200) v -= ply; else if (v < 200 - MAT) v += ply; if (ply && !pv && tP[i] >= d && (tI[i] === 1 || tI[i] === 2 && v >= b || tI[i] === 3 && v <= a)) return v; }
    if (!pv && !ec && ply) {
      const e = evaluer(); if (d < 4 && e - 110 * d >= b) return e;
      if (nul && d > 2 && e >= b && phase > 3) { passer(); const v = -chercher(d - 3 - (d > 6 ? 1 : 0), -b, -b + 1, ply + 1, false); reprendre(); if (stop) return 0; if (v >= b) return v > MAT - 200 ? b : v; }
    }
    let mieux = -1e9, mm = 0, n = 0; const a0 = a;
    for (const m of ordonner(pseudo(false), tt, ply)) {
      const p = B[m & 63], tranquille = !B[m >> 6 & 63] && !(m >> 12); if (!jouer(m)) continue; n++; let v;
      if (n === 1) v = -chercher(d - 1, -b, -a, ply + 1, true);
      else { let r = 0; if (d > 2 && n > 3 && tranquille && !ec) { r = 1 + (n > 10 ? 1 : 0) + (d > 6 ? 1 : 0); if (pv) r--; } v = -chercher(d - 1 - r, -a - 1, -a, ply + 1, true); if (r && v > a) v = -chercher(d - 1, -a - 1, -a, ply + 1, true); if (v > a && v < b) v = -chercher(d - 1, -b, -a, ply + 1, true); }
      annuler(); if (stop) return 0;
      if (v > mieux) { mieux = v; mm = m; if (v > a) { a = v; if (v >= b) { if (tranquille && ply < 128) { if (tueurs[ply * 2] !== m) { tueurs[ply * 2 + 1] = tueurs[ply * 2]; tueurs[ply * 2] = m; } hist[p * 64 + (m >> 6 & 63)] += d * d; } break; } } }
    }
    if (!n) return ec ? ply - MAT : 0;
    tK[i] = hH; tM[i] = mm; tP[i] = d; tI[i] = mieux >= b ? 2 : mieux > a0 ? 1 : 3; tV[i] = mieux > MAT - 200 ? mieux + ply : mieux < 200 - MAT ? mieux - ply : mieux; return mieux;
  }
  function reflechir({ temps = 1000, profondeur = 64 }) {
    noeuds = 0; stop = false; const t0 = heure(); limite = t0 + temps; tueurs.fill(0); hist.fill(0); const l = legaux(); if (!l.length) return null;
    let coup = l[0], note = 0, p = 0;
    for (let d = 1; d <= profondeur; d++) { const v = chercher(d, -1e6, 1e6, 0, false), i = hB & TAILLE - 1; if (stop) break; if (tK[i] === hH && l.includes(tM[i])) coup = tM[i]; note = v; p = d; if (Math.abs(v) > MAT - 200 || l.length === 1 && d > 3 || heure() - t0 > temps * .55) break; }
    return { coup, note, profondeur: p, noeuds };
  }
  /* Les niveaux faibles voient peu de coups et notent avec une marge d'erreur, comme un joueur qui débute. */
  const NIVEAUX = [
    { nom: "Débutant", d: 1, flou: 170, oubli: .22 }, { nom: "Amateur", d: 2, flou: 75, oubli: .06 }, { nom: "Joueur de club", d: 3, flou: 28, oubli: 0 },
    { nom: "Confirmé", temps: 350, prof: 5 }, { nom: "Expert", temps: 1100 }, { nom: "Maître", temps: 3500 }];
  function choisir(niv, max = 1e9, hasard = Math.random) {
    const N = NIVEAUX[niv]; if (N.temps) return reflechir({ temps: Math.min(N.temps, max), profondeur: N.prof || 64 });
    const l = legaux(); if (!l.length) return null; noeuds = 0; stop = false; limite = heure() + 4000; tueurs.fill(0); hist.fill(0);
    if (hasard() < N.oubli) return { coup: l[Math.floor(hasard() * l.length)], note: 0 };
    let m = null, s = -1e9; for (const c of l) { jouer(c); const fin = etat(); const v = fin === "mat" ? MAT : fin ? 0 : -chercher(N.d, -1e6, 1e6, 1, false); annuler(); const n = v + (Math.abs(v) > MAT - 200 ? 0 : (hasard() + hasard() - 1) * N.flou); if (n > s) { s = n; m = c; } }
    return { coup: m, note: s };
  }
  function perft(d) { if (!d) return 1; let n = 0; for (const m of pseudo(false)) if (jouer(m)) { n += perft(d - 1); annuler(); } return n; }

  charger();
  return { charger, fen, jouer, annuler, legaux, etat, echec, san, uci, deUci, choisir, reflechir, perft, matPossible, evaluer, NIVEAUX, plateau: B, get trait() { return trait; }, roi: k => rois[k], get longueur() { return pile.length / 7; } };
}
if (typeof module !== "undefined") module.exports = fabriquerMoteur;

"""Tourne et sculpte les pièces, puis écrit js/formes.js.  python3 outils/sculpter.py
1 = une case ; y vers le haut ; le cavalier regarde vers +z.  pip install numpy scikit-image fast-simplification"""
import numpy as np, base64, json, os
from skimage.measure import marching_cubes
import fast_simplification as fs
A = np.array

# ---------- profils tournés : (rayon, hauteur) ----------
def boule(c, r, a0, a1, n=14): t = np.radians(np.linspace(a0, a1, n)); return [(r * np.cos(x), c + r * np.sin(x)) for x in t]
def tore(y0, y1, r, g, n=7): t = np.linspace(-np.pi / 2, np.pi / 2, n); return [(r + g * np.cos(x), (y0 + y1) / 2 + (y1 - y0) / 2 * np.sin(x)) for x in t]
def pied(R, k=1.0):
    return [(0, 0), (R - .012, 0), (R, .012), (R, .060 * k), (R - .014, .074 * k), (R - .035, .078 * k)] + tore(.082 * k, .150 * k, R - .050, .034) + [(R - .070, .158 * k), (R - .105, .166 * k), (R - .112, .182 * k)]
def collier(y, r): return tore(y, y + .030, r, .020, 5) + tore(y + .034, y + .078, r + .012, .052) + tore(y + .082, y + .108, r + .004, .018, 5)
CORPS = {
  "pion": pied(.315) + [(.165, .235), (.128, .31), (.106, .40), (.098, .49), (.100, .525)] + tore(.530, .585, .110, .072) + [(.105, .595)] + boule(.728, .163, -52, 90),
  "tour": pied(.355, 1.12) + [(.222, .27), (.196, .36), (.180, .47), (.176, .60), (.184, .68)] + tore(.690, .725, .190, .022, 5) + tore(.730, .785, .195, .058) + [(.200, .800), (.215, .830), (.232, .850)] + tore(.852, .885, .226, .022) + [(.20, .887)],
  "fou": pied(.338, 1.06) + [(.190, .26), (.148, .35), (.118, .47), (.102, .60), (.096, .72)] + collier(.735, .092) + [(.080, .850), (.075, .870)],
  "dame": pied(.372, 1.18) + [(.215, .30), (.170, .41), (.134, .56), (.114, .72), (.104, .90), (.104, .96)] + collier(.970, .100) + [(.096, 1.085), (.098, 1.12), (.112, 1.20), (.122, 1.245)] + tore(1.250, 1.290, .118, .026) + [(.10, 1.292)],
  "roi": pied(.380, 1.24) + [(.225, .31), (.180, .43), (.144, .59), (.124, .76), (.114, .95), (.114, 1.03)] + collier(1.040, .110) + [(.106, 1.155), (.108, 1.19), (.122, 1.27), (.132, 1.315)] + tore(1.320, 1.362, .128, .027) + [(.11, 1.364)],
  "cavalier": pied(.355, 1.12) + tore(.205, .250, .235, .020, 5) + [(.215, .262), (.12, .268), (0, .268)],
}
def adoucir(p, k=3):
    p = A(p, float)
    for _ in range(k): q = np.empty((2 * len(p), 2)); q[0::2] = p; q[1::2] = p; m = .8 * p[:-1] + .2 * p[1:]; m2 = .2 * p[:-1] + .8 * p[1:]; p = np.vstack([p[:1], np.stack([m, m2], 1).reshape(-1, 2), p[-1:]])
    return p
def simplifier(p, e):
    if len(p) < 3: return p
    a, b = p[0], p[-1]; d = b - a; l = np.linalg.norm(d) + 1e-9
    h = np.abs(d[0] * (p[:, 1] - a[1]) - d[1] * (p[:, 0] - a[0])) / l; i = h.argmax()
    return np.vstack([simplifier(p[:i + 1], e)[:-1], simplifier(p[i:], e)]) if h[i] > e else A([a, b])

# ---------- distances ----------
def ell(p, c, r):
    q = p - A(c); r = A(r); a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / (r * r), axis=-1); return a * (a - 1) / np.maximum(b, 1e-6)
def cone(p, a, b, r1, r2, ex=1.0):                      # capsule conique, aplatie en x
    S = A([1 / ex, 1, 1]); p = p * S; a = A(a, float) * S; b = A(b, float) * S; d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return (np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (r1 + (r2 - r1) * t)) * min(1, ex)
def U(k, *d):
    o = d[0]
    for x in d[1:]: h = np.clip(.5 + .5 * (x - o) / k, 0, 1); o = x * (1 - h) + o * h - k * h * (1 - h)
    return o
def moins(k, a, b): h = np.clip(.5 - .5 * (a + b) / k, 0, 1); return a * (1 - h) - b * h + k * h * (1 - h)
def boite(p, c, d, r): q = np.abs(p - A(c)) - A(d) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def poly(r, y, pts):
    P = A(pts, float); d = np.full(r.shape, 1e9); s = np.ones(r.shape)
    for i in range(len(P)):
        a, b = P[i], P[i - 1]; ex, ey = b - a; wx, wy = r - a[0], y - a[1]; t = np.clip((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1)
        d = np.minimum(d, (wx - ex * t) ** 2 + (wy - ey * t) ** 2)
        c1 = y >= a[1]; c2 = y < b[1]; c3 = ex * wy > ey * wx; f = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3); s = np.where(f, -s, s)
    return s * np.sqrt(d)
def lisse(pts, k=2):                                    # arrondit un profil sans toucher à l'axe
    P = A(pts, float); return adoucir(P, k)
def tourne(p, pts, arr=.008): pts = lisse(pts); return poly(np.hypot(p[..., 0], p[..., 2]), p[..., 1], pts) - arr
def rot(p, n):                                          # ramène l'angle dans un secteur 1/n
    a = np.arctan2(p[..., 0], p[..., 2]); s = 2 * np.pi / n; a = (a + s / 2) % s - s / 2; r = np.hypot(p[..., 0], p[..., 2]); return np.stack([r * np.sin(a), p[..., 1], r * np.cos(a)], -1)

def tour_haut(p):
    d = tourne(p, [(.0, .862), (.218, .864), (.236, .885), (.246, .91), (.246, 1.075), (.176, 1.075), (.176, .985), (0, .985)])
    return moins(.012, d, boite(rot(p, 6), (0, 1.08, .22), (.040, .078, .13), .012))
def fou_haut(p):
    m = tourne(p, [(0, .85), (.072, .862), (.118, .895), (.156, .955), (.168, 1.02), (.158, 1.09), (.126, 1.17), (.078, 1.245), (.030, 1.290), (0, 1.300)], .004)
    q = p - A([0, 1.150, .118]); t = np.radians(38); fente = np.maximum(np.abs(q[..., 1] * np.cos(t) + q[..., 2] * -np.sin(t)) - .0155, -(q[..., 2] * np.cos(t) + q[..., 1] * np.sin(t)) - .095)
    return U(.012, moins(.010, m, fente), ell(p, (0, 1.328, 0), (.044, .044, .044)))
def dame_haut(p):
    d = tourne(p, [(0, 1.262), (.112, 1.262), (.128, 1.285), (.158, 1.340), (.198, 1.415), (.226, 1.462), (.226, 1.480), (.190, 1.482), (.176, 1.455), (0, 1.455)], .005)
    q = rot(p, 9); d = moins(.010, d, np.linalg.norm((q - A([0, 1.498, .212])) * A([1, 1, .55]), axis=-1) - .044)
    return U(.02, d, U(.012, ell(p, (0, 1.455, 0), (.165, .085, .165)), ell(p, (0, 1.570, 0), (.050, .050, .050))))
def roi_haut(p):
    d = tourne(p, [(0, 1.334), (.120, 1.334), (.137, 1.356), (.168, 1.410), (.206, 1.480), (.226, 1.512), (.226, 1.530), (.205, 1.545), (.150, 1.580), (.085, 1.612), (.048, 1.625), (0, 1.63)], .005)
    d = U(.010, d, tourne(p, [(0, 1.62), (.044, 1.625), (.052, 1.640), (.044, 1.655), (0, 1.66)], .004))
    e = np.abs(p[..., 2]) - .026; x, y = np.abs(p[..., 0]), p[..., 1] - 1.765                      # croix pattée
    v = np.maximum(x - (.020 + .30 * np.abs(y) ** 1.25 * 1.1), np.abs(y) - .105); h = np.maximum(np.abs(y) - (.020 + .30 * x ** 1.25 * 1.1), x - .088)
    c = np.minimum(v, h) + .010; q = np.stack([c, e + .010], -1); croix = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - .010
    return U(.014, d, croix)
def cavalier_haut(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]; ax = np.abs(x); q = np.stack([ax, y, z], -1)
    cou = U(.09, cone(p, (0, .30, -.015), (0, .50, -.085), .215, .190, .86), cone(p, (0, .50, -.085), (0, .74, -.085), .185, .150, .80), cone(p, (0, .74, -.085), (0, .93, -.005), .150, .112, .82))
    cou = U(.07, cou, ell(p, (0, .42, .10), (.130, .155, .125)))
    tete = U(.05, cone(p, (0, .955, .010), (0, .790, .215), .108, .066, .80), ell(q, (.038, .845, .060), (.066, .098, .100)))
    tete = U(.035, tete, ell(p, (0, .755, .250), (.056, .060, .064)), ell(p, (0, .715, .215), (.040, .034, .050)))
    d = U(.045, cou, tete)
    d = np.maximum(d, .262 - y)
    # gorge creusée sous la mâchoire
    d = moins(.05, d, cone(p, (-.2, .635, .215), (.2, .635, .215), .072, .072))
    # crinière : crête striée derrière l'encolure
    pts = [(1.055, .012), (1.035, -.075), (.945, -.165), (.80, -.232), (.64, -.262), (.48, -.262), (.36, -.235)]
    cr = U(.03, *[cone(p, (0, a[0], a[1]), (0, b[0], b[1]), .050, .050, .74) for a, b in zip(pts, pts[1:])])
    cr = cr + .0085 * np.sin((y * 1.0 + z * .55) * 62) * np.clip(ax / .012, 0, 1)
    d = U(.018, d, cr)
    # toupet, oreilles
    d = U(.016, d, cone(q, (.052, .985, -.012), (.066, 1.130, -.006), .037, .008))
    d = moins(.008, d, cone(q, (.060, 1.035, .030), (.068, 1.105, .012), .014, .005))
    # orbite, œil, arcade, naseau, bouche, joue
    d = moins(.016, d, ell(q, (.104, .905, .098), (.026, .024, .034))); d = np.minimum(d, ell(q, (.080, .903, .097), (.021, .018, .023)))
    d = U(.012, d, cone(q, (.070, .950, .070), (.076, .925, .135), .016, .009))
    d = moins(.010, d, ell(q, (.054, .772, .288), (.014, .012, .018)))
    d = moins(.007, d, cone(q, (.0, .728, .305), (.075, .748, .205), .0075, .0065))
    d = moins(.012, d, np.abs(np.linalg.norm((q - A([.0, .835, .050])) * A([0, 1, 1]), axis=-1) - .118) + .0 + np.where((z > .045) & (y < .86), 0, .03) + np.where(ax > .05, 0, .05) - .0055)
    return d

b64 = lambda x: base64.b64encode(np.ascontiguousarray(x).tobytes()).decode()
def ouverture(f, v, n): return np.clip(sum(np.clip(f(v + n * h) / h, 0, 1) for h in (.02, .05, .10)) / 3, 0, 1)
def sculpter(nom, f, lo, hi, faces, pas):
    ax = [np.arange(a, b, pas) for a, b in zip(lo, hi)]; g = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    v, t, _, _ = marching_cubes(f(g), 0, spacing=(pas,) * 3); v = v + A(lo); v, t = fs.simplify(v.astype(np.float32), t.astype(np.int32), max(0, 1 - faces / len(t)))
    e = 8e-4; n = np.stack([f(v + np.eye(3)[i] * e) - f(v - np.eye(3)[i] * e) for i in range(3)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    if (np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]) * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    s = float(np.abs(v).max()); print(nom, len(v), "points", len(t), "faces")
    return dict(s=round(s, 5), p=b64(np.round(v / s * 32767).astype("<i2")), n=b64(np.round(n * 127).astype("i1")), a=b64(np.round(ouverture(f, v, n) * 255).astype("u1")), i=b64(t.astype("<u2")))
def profil(nom, pts):
    p = simplifier(adoucir(pts), .0009); fin = adoucir(pts); d = np.gradient(p, axis=0); n = np.stack([d[:, 1], -d[:, 0]], 1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    a = np.zeros(len(p))
    for h in (.02, .05, .10):
        q = p + n * h; a += np.clip(np.linalg.norm(q[:, None] - fin[None], axis=-1).min(1) / h, 0, 1) / 3
    print(nom, len(p), "points de profil"); return [[round(float(x), 4), round(float(y), 4), round(float(o), 2)] for (x, y), o in zip(p, a)]

out = dict(profils={k: profil(k, v) for k, v in CORPS.items()}, tetes=dict(
  tour=sculpter("tour", tour_haut, (-.29, .84, -.29), (.29, 1.11, .29), 9000, .006),
  fou=sculpter("fou", fou_haut, (-.2, .83, -.2), (.2, 1.4, .2), 9000, .005),
  dame=sculpter("dame", dame_haut, (-.26, 1.25, -.26), (.26, 1.65, .26), 14000, .005),
  roi=sculpter("roi", roi_haut, (-.26, 1.32, -.26), (.26, 1.90, .26), 11000, .005),
  cavalier=sculpter("cavalier", cavalier_haut, (-.24, .25, -.36), (.24, 1.18, .36), 24000, .0055)))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "formes.js"), "w").write("/* Volumes des pièces, produits par outils/sculpter.py : ne pas modifier à la main. */\nconst FORMES = " + json.dumps(out) + ";\n")

"""Sculpte les chats (volumes fondus entre eux) et écrit js/formes.js.  python3 outils/sculpter.py
Repère : y vers le haut, le chat regarde vers +z, 1 = une case.  pip install numpy scikit-image fast-simplification"""
import numpy as np, base64, json, os
from skimage.measure import marching_cubes
import fast_simplification as fs

def ell(p, c, r):
    q = p - np.array(c); r = np.array(r)
    a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / (r * r), axis=-1)
    return a * (a - 1) / np.maximum(b, 1e-6)
def cap(p, a, b, r1, r2=None, ez=1.0):
    r2 = r1 if r2 is None else r2; a = np.array(a, float); b = np.array(b, float); S = np.array([1, 1, 1 / ez])
    p = p * S; a = a * S; b = b * S
    d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return (np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (r1 + (r2 - r1) * t)) * min(1, ez)
def U(k, *d):
    o = d[0]
    for x in d[1:]:
        h = np.clip(.5 + .5 * (x - o) / k, 0, 1); o = x * (1 - h) + o * h - k * h * (1 - h)
        o = np.minimum(o, 9)
    return o
def moins(k, a, b):
    h = np.clip(.5 - .5 * (a + b) / k, 0, 1); return a * (1 - h) - b * h + k * h * (1 - h)
def paire(f): return [f(-1), f(1)]

def tete(p):
    d = U(.07, ell(p, (0, 0, 0), (.285, .238, .225)), *paire(lambda s: ell(p, (s * .125, -.075, .075), (.135, .105, .115))))
    for s in (-1, 1):
        o = cap(p, (s * .165, .13, -.01), (s * .215, .365, -.02), .115, .016, .5)
        o = moins(.015, o, cap(p, (s * .168, .15, .062), (s * .210, .325, .040), .070, .006, .55))
        d = U(.035, d, o)
    return U(.03, d, *paire(lambda s: ell(p, (s * .040, -.088, .195), (.058, .045, .045))), ell(p, (0, -.135, .165), (.05, .035, .04)))
def assis(p):
    d = U(.09, ell(p, (0, .20, -.09), (.235, .20, .225)), ell(p, (0, .37, -.01), (.165, .23, .155)))
    d = U(.045, d, *paire(lambda s: ell(p, (s * .165, .14, .0), (.095, .135, .165))))
    d = U(.035, d, *paire(lambda s: cap(p, (s * .078, .36, .085), (s * .078, .06, .135), .062, .052)))
    return U(.022, d, *paire(lambda s: ell(p, (s * .080, .045, .175), (.066, .047, .080))), *paire(lambda s: ell(p, (s * .205, .042, .130), (.060, .043, .095))))
def couche(p):
    d = U(.10, ell(p, (0, .185, -.12), (.235, .185, .285)), ell(p, (0, .22, .06), (.175, .19, .17)))
    d = U(.05, d, *paire(lambda s: ell(p, (s * .185, .12, -.17), (.105, .125, .165))))
    d = U(.035, d, *paire(lambda s: cap(p, (s * .10, .10, .10), (s * .095, .05, .30), .062, .050)))
    return U(.022, d, *paire(lambda s: ell(p, (s * .095, .046, .335), (.064, .047, .078))), *paire(lambda s: ell(p, (s * .255, .040, -.02), (.055, .040, .090))))
def debout(p):
    d = U(.09, ell(p, (0, .345, -.17), (.175, .165, .20)), ell(p, (0, .36, .04), (.165, .165, .18)))
    d = U(.05, d, cap(p, (0, .40, .10), (0, .50, .16), .12, .11))
    for z in (.105, -.225):
        d = U(.045, d, *paire(lambda s: cap(p, (s * .092, .27, z), (s * .098, .06, z + .01), .070, .052)))
        d = U(.022, d, *paire(lambda s: ell(p, (s * .098, .044, z + .042), (.064, .045, .080))))
    return d

def sculpter(f, lo, hi, faces, pas=.0085):
    ax = [np.arange(a, b, pas) for a, b in zip(lo, hi)]
    g = np.stack(np.meshgrid(*ax, indexing="ij"), -1)
    v, t, _, _ = marching_cubes(f(g), 0, spacing=(pas,) * 3); v = v + np.array(lo)
    v, t = fs.simplify(v.astype(np.float32), t.astype(np.int32), 1 - faces / len(t))
    e = 1e-3; n = np.stack([f(v + np.eye(3)[i] * e) - f(v - np.eye(3)[i] * e) for i in range(3)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if (np.cross(b - a, c - a) * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
    s = float(np.abs(v).max()); b64 = lambda x: base64.b64encode(x.tobytes()).decode()
    print(f.__name__, len(v), "points", len(t), "faces")
    return dict(s=round(s, 5), p=b64(np.round(v / s * 32767).astype("<i2")), n=b64(np.round(n * 127).astype("i1")), i=b64(t.astype("<u2")))

out = dict(tete=sculpter(tete, (-.42, -.30, -.32), (.42, .46, .34), 6500),
  assis=sculpter(assis, (-.36, -.03, -.40), (.36, .66, .34), 5000),
  couche=sculpter(couche, (-.38, -.03, -.50), (.38, .46, .50), 5000),
  debout=sculpter(debout, (-.30, -.03, -.46), (.30, .70, .36), 5500))
dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "js", "formes.js")
open(dest, "w").write("/* Volumes des chats, produits par outils/sculpter.py : ne pas modifier à la main. */\nconst FORMES = " + json.dumps(out) + ";\n")

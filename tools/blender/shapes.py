"""Simple solid shapes for props and animals, laid out on the same kind of grids as the people."""
import math
import numpy as np
import flea as F
from flea import TAU, Builder, rgb, smooth, tube
from folk import CLOTH, EYE_K, HAIR_K, LEATHER, METAL, SKIN_K, WET, WOOD
CLAY, FOOD = 8, 9
rng = np.random.default_rng(1348)

def reseed(k=1348):
    global rng
    rng = np.random.default_rng(k)

def shade(col, a=.86, z=1.14):
    return rgb(col) * rng.uniform(a, z)

def beam(b, p0, p1, w, h, col, kind=WOOD, bone='o', up=(0, 0, 1), rough=.02, rings=4, taper=1.0, bend=0.0, edge=.5, cav=0.0):
    """A squared timber or slab from p0 to p1, with worn edges."""
    p0, p1 = np.asarray(p0, float), np.asarray(p1, float)
    L = np.linalg.norm(p1 - p0); T = (p1 - p0) / L
    u = np.asarray(up, float)
    if abs(u @ T) > .95:
        u = np.array([0, 1.0, 0])
    u = u - T * (u @ T); u /= np.linalg.norm(u); s = np.cross(T, u)
    k = .22 * min(w, h)
    sec = np.array([(-w / 2 + k, h / 2), (w / 2 - k, h / 2), (w / 2, h / 2 - k), (w / 2, -h / 2 + k), (w / 2 - k, -h / 2), (-w / 2 + k, -h / 2), (-w / 2, -h / 2 + k), (-w / 2, h / 2 - k)])
    e = min(k, L * .2)
    prof = [(0, 0.0), (0, .82), (e, 1.0)] + [(e + (L - 2 * e) * t, 1.0) for t in np.linspace(0, 1, rings)[1:-1]] + [(L - e, 1.0), (L, .82), (L, 0.0)]
    P, E = [], []
    off = rng.uniform(0, 40, 3)
    for t, sc in prof:
        f = 1 + (taper - 1) * t / L
        q = sec * sc * f + (rng.normal(0, rough, (8, 2)) if sc == 1.0 else 0)
        c = p0 + T * t + u * bend * math.sin(math.pi * t / L)
        P.append(c + q[:, :1] * s + q[:, 1:] * u)
        E.append(np.stack([q[:, 0] * 5 + off[0], q[:, 1] * 5 + off[1], np.full(8, t * .45 + off[2])], -1))
    rim = np.zeros((len(prof), 8)); rim[1] = rim[-2] = .5 * edge; rim[2:-2, [0, 1, 4, 5]] = .35 * edge
    b.grid(np.stack(P), rgb(col) * rng.uniform(.88, 1.12), bone, wrap=True, kind=kind, eye=np.stack(E), rim=rim, cav=cav)

def lathe(b, prof, col, kind=CLAY, bone='o', at=(0, 0, 0), seg=16, wob=.0, rim=0.0, cav=0.0, grain=False, axis=None, cols=None):
    """Turned on a wheel: prof is a list of (radius, height). cols may give one colour per ring."""
    a = np.arange(seg) / seg * TAU
    P = np.stack([np.stack([np.cos(a) * r, np.sin(a) * r, np.full(seg, z, float)], -1) for r, z in prof])
    if wob:
        P[..., :2] *= 1 + wob * np.sin(a * 3 + 1)[None, :, None] + rng.normal(0, wob * .4, P.shape[:2])[..., None]
    E = np.stack([np.repeat((a * 3)[None], len(prof), 0) * 2.2, np.zeros(P.shape[:2]), P[..., 2] * .5], -1)
    if axis is not None:
        P = P @ np.asarray(axis, float).T
    C = rgb(col) if cols is None else np.stack([rgb(c) for c in cols])[:, None]
    f = lambda v: np.asarray(v, float)[:, None] if np.ndim(v) else v
    b.grid(P + np.asarray(at, float), C, bone, wrap=True, kind=kind, eye=E if grain else None, rim=f(rim), cav=f(cav))

def pipe(b, pts, r, col, kind=WOOD, bone='o', seg=8, rings=8, flat=None, up=(0, 0, 1), shape=None, mirror=False, rim=.1, cav=0.0, caps=(True, True)):
    P = tube(pts, r if np.ndim(r) else [r, r], seg=seg, rings=rings, flat=flat, up=up, shape=shape, caps=caps)
    n = len(P)
    a = np.arange(seg) / seg * TAU
    E = np.stack([np.repeat((np.cos(a) * 2)[None], n, 0), np.repeat((np.sin(a) * 2)[None], n, 0), np.repeat(np.linspace(0, 1.5, n)[:, None], seg, 1)], -1) + rng.uniform(0, 30)
    b.grid(P, rgb(col) * rng.uniform(.92, 1.08), bone, wrap=True, kind=kind, eye=E if kind == WOOD else None, mirror=mirror, rim=rim, cav=cav)
    return P

def rope(b, pts, r=.06, col='#a98a58', bone='o', rings=30, seg=6):
    pipe(b, pts, [r, r], col, HAIR_K, bone, seg=seg, rings=rings, shape=lambda t, a: 1 + .18 * np.sin(a * 2 + t * rings * 2.1))

def hoop(b, r, z, t, col='#6f5c48', kind=METAL, h=.12, at=(0, 0, 0), seg=16, axis=None):
    lathe(b, [(r, z - h), (r + t, z - h), (r + t * 1.2, z), (r + t, z + h), (r, z + h)], col, kind, at=at, seg=seg, rim=[0, .6, .1, .6, 0], axis=axis)

def cone(b, p, q, r, col, bone='o', kind=HAIR_K, bend=(0, 0, 0), seg=4, rings=3, mirror=False):
    F.cone(b, p, q, r, bone, col=rgb(col) * rng.uniform(.8, 1.25), seg=seg, rings=rings, bend=bend, kind=kind, mirror=mirror)

def tufts(b, P, col, bone, n, ln, flow, r=.05, seg=4, mirror=False, zmin=-9):
    P = np.asarray(P)
    for i in rng.integers(0, P.shape[0] * P.shape[1], n):
        r0, c0 = divmod(int(i), P.shape[1])
        p = P[r0, c0]
        if p[2] < zmin:
            continue
        o = p - P[r0].mean(0); o /= max(np.linalg.norm(o), 1e-6)
        L = ln * rng.uniform(.7, 1.3)
        bn = bone if isinstance(bone, str) else bone(p)
        F.cone(b, p - o * .04, p + (o * .55 + np.asarray(flow, float) + rng.normal(0, .18, 3)) * L, r, bn, col=rgb(col) * rng.uniform(.75, 1.3), seg=seg, rings=3, bend=o * L * .15, kind=HAIR_K, mirror=mirror)

def eyeball(b, c, R, yaw, bone, lid, skin, white='#eadfca', edge=22, pitch=0.0, mirror=False, low=True):
    """An eye looking sideways by yaw degrees, with a lid that has its own bone so it can shut."""
    n, m = 8, 12
    th = np.linspace(0, math.pi * .6, n)[:, None]; a = (np.arange(m) / m * TAU)[None]
    d = np.stack([np.sin(th) * np.cos(a), -np.cos(th) * np.ones_like(a), np.sin(th) * np.sin(a)], -1)
    y, p = math.radians(yaw), math.radians(pitch)
    Rz = np.array([[math.cos(y), -math.sin(y), 0], [math.sin(y), math.cos(y), 0], [0, 0, 1]]); Rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    M = Rz @ Rx
    c = np.asarray(c, float)
    b.grid(c + d @ M.T * R, rgb(white), bone, wrap=True, kind=EYE_K, eye=d, uvscale=2.2, mirror=mirror)
    lat = np.linspace(-1, 1, 9) * math.radians(90)
    for up in (True, False):
        if not up and not low:
            continue
        sg = 1 if up else -1
        rows = []
        for el, h in ((edge if up else -24, -.01), (edge if up else -24, .10), ((edge if up else -24) + sg * 25, .16), (sg * 75, .13), (sg * 110, .02)):
            e = math.radians(el); r = R * (1 + h)
            rows.append(np.stack([r * np.sin(lat), -r * np.cos(lat) * math.cos(e), r * np.cos(lat) * math.sin(e)], -1))
        b.grid(c + np.stack(rows) @ M.T, rgb(skin), lid if up and lid else bone, kind=SKIN_K, cav=np.array([.9, .3, 0, 0, .2])[:, None], uvscale=1.4, mirror=mirror)

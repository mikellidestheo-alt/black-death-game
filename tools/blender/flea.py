"""Builds the flea in Blender from pictures 01 and 02.

Every part is a shaped grid, measured from the picture: 100 picture pixels = 1 unit,
feet on z = 0, face towards -Y, his left on +X (the right of the picture).
Because the same code makes every face, the expressions are exact shape keys.
"""
import math
import numpy as np

TAU = 2 * math.pi
PX, PZ = 690.0, 320.0                       # the fan centre in the side view, in picture pixels
def side(px, py):                            # side-view pixels to (y, z)
    return (px - PX) / 100.0, (683 - py) / 100.0

def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def gauss(x, z, cx, cz, sx, sz):
    return np.exp(-((x - cx) / sx) ** 2 - ((z - cz) / sz) ** 2)

# ---------------------------------------------------------------- colours (sRGB hex -> linear)
def rgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)

SKIN, SKIN_D = rgb('#8f6840'), rgb('#4a2d1a')
PLATE, SHADE = rgb('#8a5421'), rgb('#3a2112')
BELLY, BELLY_L = rgb('#8a3212'), rgb('#cc7a2c')
LEG = rgb('#7a5631')
HI = 1                                       # 1 = the game model; higher = the finer copy it is baked from
CLAW, HAIR = rgb('#4b4744'), rgb('#33211a')
MOUTH, TONGUE, TOOTH = rgb('#57211b'), rgb('#a8564a'), rgb('#d9c7a0')
EYE = rgb('#eadfca')


class Builder:
    """Collects grids into one mesh with colours, bones and packed texture space."""

    def __init__(self):
        self.v, self.f, self.uv, self.col, self.rim, self.cav, self.kind, self.eye = [], [], [], [], [], [], [], []
        self.w = {}                          # bone -> list of (vertex, weight)
        self.parts = []                      # (first face, count, width, height)
        self.n = 0

    def grid(self, P, col, bone, rim=0.0, cav=0.0, wrap=False, kind=0, eye=None, uvscale=1.0, mirror=False):
        """P is rows x columns x 3. bone is a name, or a dict of name -> weights per row."""
        P = np.asarray(P, float)
        n, m, _ = P.shape
        if mirror:
            P = P * np.array([-1, 1, 1])
        full = lambda a, d: np.broadcast_to(np.asarray(a, float), (n, m) + d).reshape((n * m,) + d)
        base = self.n
        self.v.append(P.reshape(-1, 3))
        self.col.append(full(col, (3,)))
        self.rim.append(full(rim, ()))
        self.cav.append(full(cav, ()))
        self.kind.append(np.full(n * m, kind))
        self.eye.append(full(0.0 if eye is None else eye, (3,)))
        cols = m if wrap else m - 1
        Q = np.concatenate([P, P[:, :1]], 1) if wrap else P
        du = np.linalg.norm(np.diff(Q, axis=1), axis=2)
        dv = np.linalg.norm(np.diff(P, axis=0), axis=2)
        U = np.concatenate([[0], np.cumsum(du.max(0) * 0.5 + du.mean(0) * 0.5)]) * uvscale
        V = np.concatenate([[0], np.cumsum(dv.mean(1) * 0.7 + dv.max(1) * 0.3 + 1e-4)]) * uvscale
        start = len(self.f)
        for i in range(n - 1):
            for j in range(cols):
                k = (j + 1) % m
                quad = [base + i * m + j, base + i * m + k, base + (i + 1) * m + k, base + (i + 1) * m + j]
                uv = [(U[j], V[i]), (U[j + 1], V[i]), (U[j + 1], V[i + 1]), (U[j], V[i + 1])]
                if mirror:
                    quad, uv = quad[::-1], uv[::-1]
                self.f.append(quad)
                self.uv.append(uv)
        self.parts.append((start, len(self.f) - start, U[-1], V[-1]))
        bones = {bone: 1.0} if isinstance(bone, str) else bone
        for b, w in bones.items():
            w = np.broadcast_to(np.asarray(w, float).reshape(-1, 1) if np.ndim(w) else w, (n, m)).reshape(-1)
            self.w.setdefault(b, []).extend((base + i, float(x)) for i, x in enumerate(w) if x > 1e-4)
        self.n += n * m


# ---------------------------------------------------------------- tubes
def catmull(pts, n):
    p = np.asarray(pts, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, len(p) - 3 - 1e-9, n)
    i = t.astype(int)
    u = (t - i)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u ** 2 + (3 * b - a - 3 * c + d) * u ** 3)

def tube(pts, radii, seg=10, rings=12, flat=None, up=(0, 0, 1), shape=None, caps=(True, True), path=None):
    """A swept tube with rounded ends. radii are spread evenly; flat squashes it along its 'up' side."""
    C = catmull(pts, rings) if path is None else np.asarray(path, float)
    rings = len(C)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    t = np.linspace(0, 1, rings)
    R = np.interp(t, np.linspace(0, 1, len(radii)), radii)
    N = np.zeros_like(C)
    u = np.asarray(up, float)
    for i in range(rings):
        u = u - T[i] * (u @ T[i])
        if np.linalg.norm(u) < 1e-3:
            u = np.cross(T[i], (1, 0, 0))
        u = u / np.linalg.norm(u)
        N[i] = u
    B = np.cross(T, N)
    a = np.arange(seg) / seg * TAU
    F = np.ones(rings) if flat is None else np.interp(t, np.linspace(0, 1, len(flat)), flat)
    rr = R[:, None] * (np.ones((rings, seg)) if shape is None else shape(t[:, None], a[None, :]))
    P = C[:, None] + rr[..., None] * (np.cos(a)[None, :, None] * N[:, None] * F[:, None, None] + np.sin(a)[None, :, None] * B[:, None])
    out = [P]
    if caps[0]:
        out.insert(0, np.stack([C[0] - T[0] * R[0] * 0.42 + (P[0] - C[0]) * 0.62, np.repeat((C[0] - T[0] * R[0] * 0.55)[None], seg, 0)][::-1]))
    if caps[1]:
        out.append(np.stack([C[-1] + T[-1] * R[-1] * 0.42 + (P[-1] - C[-1]) * 0.62, np.repeat((C[-1] + T[-1] * R[-1] * 0.55)[None], seg, 0)]))
    return np.concatenate(out)

def cone(b, base, tip, r, bone, col=HAIR, seg=4, bend=(0, 0, 0), rings=3, mirror=False, kind=0):
    base, tip = np.asarray(base, float), np.asarray(tip, float)
    mid = (base + tip) / 2 + np.asarray(bend, float)
    P = tube([base, mid, tip], [r, r * 0.72, r * 0.08], seg=seg, rings=rings, caps=(False, False))
    b.grid(P, col, bone, wrap=True, mirror=mirror, kind=kind)


# ---------------------------------------------------------------- body fan: phi is the angle round the side view, lam goes across
def fan(phi, lam, r, W, drop=0.0):
    c = np.cos(lam)
    rr = r * np.sign(c) * np.abs(c) ** 0.86
    s = np.abs(np.sin(lam))
    y0, z0 = side(PX, PZ)
    return np.stack([W * np.sin(lam) * np.ones_like(rr), y0 + rr * np.cos(phi) - 0.10 * drop * s ** 4, z0 + rr * np.sin(phi) - drop * s ** 4], -1)

CORE_PHI = np.radians([-60, -42, -13, 14, 37, 61, 88, 112, 140, 165, 185, 205, 225, 245, 262, 280, 300])
CORE_R = np.array([1.74, 1.88, 1.96, 1.98, 1.96, 1.94, 1.92, 1.88, 1.70, 1.35, 1.10, 1.06, 1.17, 1.36, 1.53, 1.62, 1.74])

def core_r(phi):
    return np.interp((phi + math.pi / 3) % TAU - math.pi / 3, CORE_PHI, CORE_R)

PLATES = [  # rear edge, front edge (degrees), widest lam, radius, width, drop
    (89, 126, 78, 2.06, 1.48, 0.46), (62, 92, 80, 2.08, 1.52, 0.40), (37, 65, 79, 2.10, 1.53, 0.30),
    (13, 40, 73, 2.13, 1.52, 0.22), (-14, 16, 66, 2.13, 1.50, 0.12), (-43, -11, 60, 2.05, 1.46, 0.06),
]

def plate(b, front, rear, lam_max, R, W, drop, rng, bone='body', nu=23, lam_mid=0.0, thick=0.10, corner=0.24, tilt=0.0, col=PLATE, point=0.0):
    """One curved armour plate: a rounded slab with a raised, worn rim along its free edge."""
    #        across the plate: position, lift, rim colour, seam darkness
    prof = [(0.00, -0.10, 0, 1.0), (0.10, -0.01, .1, .5), (0.30, 0.03, 0, 0), (0.55, 0.05, 0, 0), (0.78, 0.055, 0, .12), (0.87, 0.075, .55, .25),
            (0.94, 0.115, 1, 0), (0.995, 0.105, 1, 0), (1.015, 0.05, .7, .1), (1.00, -0.02, .1, .8), (0.90, -0.07, 0, 1.0)]
    u = np.linspace(-1, 1, nu)
    u = np.sign(u) * (1 - (1 - np.abs(u)) ** 1.25)         # closer together near the corners
    k = np.clip((np.abs(u) - (1 - corner)) / corner, 0, 1)
    shrink = 1 - 0.36 * (1 - np.sqrt(np.clip(1 - k ** 2.2, 0, 1)))
    wob = np.interp(np.linspace(0, 1, nu), np.linspace(0, 1, 11), rng.normal(0, 0.022, 11))
    nick = np.zeros(nu)
    wob = wob * min(1, lam_max / 40)
    for c in () if nu < 15 else rng.choice(np.arange(3, nu - 3), 2, replace=False):
        nick[c] = 0.055
    P, rim, cav, tone = [], [], [], []
    for (s, h, rm, cv) in prof:
        q = 0.5 + (s - 0.5) * shrink
        q = q + (wob - nick) * smooth(0.6, 1.0, s) + point * np.exp(-(u / 0.13) ** 2) * smooth(0.5, 1, s)
        phi = math.radians(front) + (math.radians(rear) - math.radians(front)) * q + 0.0
        lam = lam_mid + u * math.radians(lam_max)
        phi = phi - tilt * np.abs(lam)
        tone.append(np.full(nu, np.interp(s, [0, .2, .6, .9], [1, .75, .12, 0])))
        end = smooth(0.93, 1.0, np.abs(u))
        lift = h / 0.10 * thick * (1 - 0.0 * end) - 0.13 * end * (np.abs(u) > 0.999)
        P.append(fan(phi, lam, R + lift, W + lift * 0.8, drop))
        endrim = smooth(0.86, 0.95, np.abs(u)) * (np.abs(u) < 0.999)
        rim.append(np.maximum(rm, endrim * (0.75 if h > 0 else 0)))
        cav.append(np.maximum(cv, (np.abs(u) > 0.999) * 1.0))
    k = np.stack(tone)[..., None] * .8
    b.grid(np.stack(P), col * (1 - k) + SHADE * k, bone, rim=np.stack(rim), cav=np.stack(cav))


# ---------------------------------------------------------------- the face
HC = np.array([0.0, -1.10, 4.70])            # head centre
AX = np.array([1.05, 0.86, 0.94])            # half width, depth, height
EYE_C = np.array([0.60, -0.50, 0.12])        # from the head centre
EYE_R = 0.325

NEUTRAL = dict(up=0.014, down=0.018, width=0.60, curve=-0.20, corner=0.0, shift=0.0, jaw=0.0, lip=1.0,
               lid_u=20.0, lid_l=-17.0, slant=4.0, eye=1.0, brow_in=0.0, brow_out=0.0, brow_mid=0.0, cheek=0.0, ant=0.0)
def face(**k):
    return {**NEUTRAL, **k}

FACES = {
    'smug': face(curve=0.10, corner=0.17, shift=0.03, lid_u=15, lid_l=-17, slant=9, brow_in=-0.05, cheek=0.3),
    'delight': face(up=0.10, down=0.36, width=0.74, curve=0.36, jaw=0.55, lid_u=52, lid_l=-38, slant=0, eye=1.05, brow_in=0.03, brow_out=0.07, brow_mid=0.09, cheek=1.0, ant=0.3),
    'bored': face(curve=-0.42, lid_u=2, lid_l=-19, slant=-7, brow_in=0.05, brow_out=0.0, ant=-1.0),
    'fear': face(up=0.13, down=0.20, width=0.50, curve=-0.55, jaw=0.6, lid_u=78, lid_l=-68, slant=0, eye=1.14, brow_in=0.10, brow_out=0.10, brow_mid=0.14, ant=0.6),
    'disgust': face(curve=-0.78, width=0.58, lid_u=21, lid_l=-15, slant=8, brow_in=-0.05, brow_out=0.06, cheek=0.35),
    'talk': face(up=0.05, down=0.17, width=0.50, curve=-0.02, jaw=0.35),
    'cough': face(up=0.08, down=0.22, width=0.36, curve=-0.05, jaw=0.6, lid_u=0, lid_l=-3, slant=6, brow_in=-0.09, brow_mid=-0.05, cheek=0.5),
    'blink': face(lid_u=-13.5, lid_l=-14.5, brow_mid=-0.02),
}

def head_radius(d):
    p = 2.35
    ax = AX.copy()
    wide = 1 + 0.07 * smooth(0.05, -0.5, d[..., 2]) - 0.06 * smooth(0.45, 0.95, d[..., 2])
    q = np.abs(d / ax) ** p
    q[..., 0] /= wide ** p
    return q.sum(-1) ** (-1 / p)

def head_front(x, z):
    """How far forward the bare head is at a point in the front view."""
    k = np.clip(1 - np.abs(x / AX[0]) ** 2.35 - np.abs(z / AX[2]) ** 2.35, 0, 1)
    return -AX[1] * k ** (1 / 2.35)

def face_relief(x, z, front, fc):
    """The lumps and folds of the toad-like face, in head units, x and z from the front view."""
    a = np.abs(x)
    d = np.zeros_like(x)
    d += 0.21 * gauss(a, z, 0, -0.16, 0.40, 0.38)                                  # muzzle
    d += 0.17 * gauss(a, z, 0, -0.05, 0.16, 0.17)                                  # nose
    d += 0.10 * gauss(a, z, 0, 0.15, 0.11, 0.18)
    d -= 0.13 * gauss(a, z, 0.125, -0.085, 0.036, 0.05)                           # nostrils
    d += 0.03 * gauss(a, z, 0.19, -0.09, 0.06, 0.09)
    ex, ez = a - EYE_C[0], z - EYE_C[2]
    d -= 0.27 * np.exp(-(ex / 0.31) ** 2 - (ez / 0.25) ** 2)                       # sockets
    r = np.hypot(ex / 1.12, ez)
    below = smooth(0.03, -0.18, ez)
    d += below * (0.11 * np.exp(-((r - 0.415) / 0.055) ** 2) - 0.05 * np.exp(-((r - 0.492) / 0.024) ** 2)
                  + 0.055 * np.exp(-((r - 0.555) / 0.045) ** 2) - 0.02 * np.exp(-((r - 0.625) / 0.022) ** 2))   # eye bags
    lift = 0.10 * fc['cheek']
    d += (0.10 + 0.07 * fc['cheek']) * gauss(a, z, 0.68, -0.40 + lift, 0.24, 0.22)  # cheeks
    t = np.clip((a - 0.24) / 0.50, 0, 1)                                           # fold from nose to beyond the mouth
    line = -0.12 - 0.17 * t ** 1.7
    d -= 0.022 * np.exp(-((z - line) / 0.028) ** 2) * smooth(0.22, 0.32, a) * smooth(0.80, 0.62, a)
    d += 0.03 * gauss(a, z, 0, -0.74, 0.34, 0.12)                                  # chin
    d -= 0.045 * np.exp(-((z + 0.60 + 0.10 * a) / 0.03) ** 2) * smooth(0.40, 0.2, a)
    d -= 0.09 * gauss(a, z, 0, 0.38, 0.045, 0.16)
    for k in (0.055, 0.115):                                                       # little pleats over the nose
        d -= 0.022 * np.exp(-((z - k - 0.12 * a) / 0.014) ** 2) * smooth(0.17, 0.08, a)                                   # frown line
    return d * front

def mouth_line(t, fc):
    """Lip line: angle t round the mouth to an offset (x, z) from the mouth centre, plus where it is along the lip."""
    x = np.cos(t)
    s = np.sin(t)
    prof = np.clip(1 - x ** 2, 0, 1) ** 0.62
    z = fc['curve'] * (x ** 2 - 0.35) * 0.55 + fc['corner'] * smooth(0.25, 1.0, x)
    z = z + np.where(s >= 0, fc['up'], -fc['down']) * prof
    z = z - 0.035 * np.exp(-(x / 0.16) ** 2) * (s >= 0) * (1 if fc['down'] < 0.05 else 0.4)      # beak-like point
    z = z - 0.035 * np.exp(-(x / 0.16) ** 2) * (s < 0) * (1 if fc['down'] < 0.05 else 0)
    return fc['width'] * x + fc['shift'], z

def build_head(b, fc):
    seg, base = 48, 23
    out = (base - 1) * HI + 1
    seg *= HI
    t = np.arange(seg) / seg * TAU
    t = t - 0.16 * np.sin(2 * t)                       # more points along the lips
    m0 = np.array([0.0, -1.0, -0.47]); m0 /= np.linalg.norm(m0)
    ex = np.array([1.0, 0, 0]); ez = np.cross(ex, m0); ez = ez if ez[2] > 0 else -ez
    mx, mz = mouth_line(t, fc)
    rings, rim, cav, col = [], [], [], []

    def on_head(qx, qz, lift):
        rho = np.maximum(np.hypot(qx, qz), 1e-6)
        d = np.cos(rho)[:, None] * m0 + (np.sin(rho) / rho)[:, None] * (qx[:, None] * ex + qz[:, None] * ez)
        p = d * head_radius(d)[:, None]
        front = smooth(0.25, -0.25, p[:, 1])
        p = p + d * (face_relief(p[:, 0], p[:, 2], front, fc) + lift)[:, None]
        return p

    e = np.linspace(0, 1, out) ** 1.45
    lower = smooth(0.2, -0.6, np.sin(t))
    flesh = SKIN
    # inside of the mouth, then the lips, then the head
    lips = on_head(mx, mz, 0.0)
    mid = lips.mean(0)
    for depth, size in ((0.62, 0.03), (0.58, 0.55), (0.34, 0.92), (0.10, 1.0)):
        p = mid + (lips - mid) * size
        p[:, 1] = p[:, 1] * 0.5 + mid[1] * 0.5 if depth > 0.3 else p[:, 1]
        p[:, 1] += depth
        rings.append(p); rim.append(np.zeros(seg)); cav.append(np.full(seg, 0.9 if depth > 0.3 else 0.6)); col.append(np.tile(MOUTH, (seg, 1)))
    rings.append(on_head(mx, mz, 0.015)); rim.append(np.zeros(seg)); cav.append(np.full(seg, 0.95)); col.append(np.tile(SKIN_D, (seg, 1)))
    rmax = 2.25
    tc = np.stack([np.cos(t), np.sin(t)], 1)
    for j, k in enumerate(e[1:], 1):
        i = j / HI
        reach = k * rmax
        qx = mx * (1 - k) ** 1.5 + reach * tc[:, 0]
        qz = mz * (1 - k) ** 1.5 + reach * tc[:, 1]
        roll = np.interp(i, [0, 1, 2, 3, 4, 5], [.012, .034, .044, .022, -.008, 0]) * fc['lip']
        p = on_head(qx, qz, roll)
        rings.append(p); rim.append(np.full(seg, np.interp(i, [0, 1, 2, 3], [0, .6, .35, 0]))); cav.append(np.full(seg, np.interp(i, [0, .5, 1.1, 3, 4, 5.5], [1, .7, 0, 0, .45, 0])))
        col.append(np.tile(flesh, (seg, 1)))
    P = np.stack(rings)
    # the jaw swings down for open mouths
    fall = np.concatenate([np.ones(5), (1 - e[1:]) ** 0.8])[:, None] * lower[None]
    P[..., 2] -= 0.16 * fc['jaw'] * fall
    P[..., 1] += 0.05 * fc['jaw'] * fall
    x, z = P[..., 0], P[..., 2]
    fr = smooth(0.1, -0.3, P[..., 1])
    a = np.abs(x)
    dark = 1.0 * gauss(a, z, 0.125, -0.085, 0.04, 0.052) + 0.45 * np.exp(-((a - .6) / .42) ** 2 - ((z - .06) / .36) ** 2) + 0.7 * gauss(a, z, 0, .36, .06, .2)
    line = -0.12 - 0.17 * np.clip((a - 0.24) / 0.50, 0, 1) ** 1.7
    dark = dark + 0.35 * np.exp(-((z - line) / 0.04) ** 2) * smooth(0.22, 0.32, a) * smooth(0.84, 0.66, a)
    bag = np.hypot((a - .6) / 1.12, z - .12)
    dark = dark + smooth(.05, -.12, z - .12) * (.55 * np.exp(-((bag - .492) / .02) ** 2) + .4 * np.exp(-((bag - .625) / .02) ** 2))
    lightp = 0.5 * gauss(a, z, 0, -0.02, 0.10, 0.16) + 0.25 * gauss(a, z, 0, -0.72, 0.3, 0.12) + 0.3 * gauss(a, z, 0.68, -0.38, .2, .18)
    C = np.stack(col)
    top = smooth(0.3, 0.75, z)[..., None]
    C = C * (1 - 0.45 * top) + PLATE * 0.45 * top
    keep = np.zeros(P.shape[:2]); keep[5:] = 1
    b.grid(P + HC, C, 'head', rim=np.maximum(np.stack(rim), lightp * fr * keep), cav=np.clip(np.maximum(np.stack(cav), dark * fr * keep), 0, 1), wrap=True, uvscale=1.75, kind=4)
    b.jaw_anchor = (P[4] + HC, lips + HC)

    # tongue and a few blunt teeth, hidden until he opens his mouth; one snaggle tooth always shows
    drop = 0.16 * fc['jaw'] + fc['down']
    centre = HC + mid
    tg = tube([centre + (0, 0.50, -0.02 - drop * .55), centre + (0, 0.28, 0.0 - drop * .55), centre + (0, 0.10, -0.05 - drop * .72)], [0.20, 0.25, 0.17], seg=10, rings=6, flat=[0.32, 0.32, 0.3])
    b.grid(tg, TONGUE, 'head', wrap=True, kind=2)
    P5 = P + HC
    for sx, up_row in ((0.62, True), (-0.62, True), (0.78, False), (-0.78, False), (0.55, False), (-0.55, False)):
        ang = math.acos(sx) if up_row else -math.acos(sx)
        j = int(np.argmin(np.abs(np.angle(np.exp(1j * (t - ang))))))
        root = P5[4, j] + (0, 0.07, 0.03 if up_row else -0.03)
        tip = root + ((0, -0.0, -0.09) if up_row else (0, -0.0, 0.10))
        b.grid(tube([root, (root + tip) / 2, tip], [0.050, 0.052, 0.030], seg=6, rings=3), TOOTH, 'head', wrap=True, kind=2)
    j = int(np.argmin(np.abs(np.angle(np.exp(1j * (t - -math.acos(0.36)))))))
    root = P5[4, j] + (0, 0.02, -0.03)
    b.grid(tube([root, root + (0.004, -0.045, 0.05), root + (0.012, -0.055, 0.115)], [0.042, 0.036, 0.008], seg=6, rings=4), TOOTH, 'head', wrap=True, kind=2)

    for s in (1, -1):
        build_eye(b, fc, s)
        build_brow(b, fc, s)
        build_antenna(b, fc, s)

def build_eye(b, fc, s):
    c = HC + EYE_C * (s, 1, 1)
    R = EYE_R * fc['eye']
    n, m = 11, 16
    th = np.linspace(0, math.pi * 0.62, n)[:, None]
    a = (np.arange(m) / m * TAU)[None]
    d = np.stack([np.sin(th) * np.cos(a), -np.cos(th) * np.ones_like(a), np.sin(th) * np.sin(a)], -1)
    b.grid(c + d * R, EYE, 'eye.L' if s > 0 else 'eye.R', wrap=True, kind=1, eye=d, uvscale=1.7)

    slant = math.radians(fc['slant']) * s
    for upper in (True, False):
        edge = fc['lid_u'] if upper else fc['lid_l']
        end = 128 if upper else -108
        sg = 1 if upper else -1
        #  how far round the ball, how far out from it, rim, dark
        prof = [(9, -0.012, 0, 1), (1.5, 0.004, .1, .9), (-1.0, 0.028, .5, .2), (0.5, 0.055, .8, 0), (6, 0.068, .35, 0), (15, 0.060, 0, .25), (22, 0.066, 0, .1)]
        rows, rim, cav = [], [], []
        lat = np.linspace(-1, 1, 15) * math.radians(88)
        for k, (off, h, rm, cv) in enumerate(prof):
            rows.append((edge + sg * off, h, rm, cv))
        for f in (0.30, 0.6, 1.0):
            e0 = edge + sg * 22
            rows.append((e0 + (end - e0) * f, 0.064 - 0.03 * f, 0, 0.1 + 0.4 * f))
        P = []
        for (el, h, rm, cv) in rows:
            el = math.radians(el)
            r = R + h * (1.0 if upper else 0.8)
            p = np.stack([r * np.sin(lat), -r * np.cos(lat) * math.cos(el), r * np.cos(lat) * math.sin(el)], -1)
            cs, sn = math.cos(slant), math.sin(slant)
            p = np.stack([p[:, 0] * cs - p[:, 2] * sn, p[:, 1], p[:, 0] * sn + p[:, 2] * cs], -1)
            P.append(c + p); rim.append(np.full(15, rm * 0.8)); cav.append(np.maximum(cv, smooth(1.25, 1.5, np.abs(lat)) * .8))
        b.grid(np.stack(P), SKIN * 0.92, 'head', rim=np.stack(rim), cav=np.stack(cav), uvscale=1.3, kind=4)

def build_brow(b, fc, s):
    pts = [(1.05, 0.22, .00, 'o'), (1.02, 0.42, .10, 'o'), (0.82, 0.57, .15, 'o'), (0.55, 0.52, .15, 'm'), (0.33, 0.38, .13, 'i'), (0.17, 0.22, .10, 'i')]
    path = []
    for x, z, out, w in pts:
        y = head_front(x * 0.93, min(z, .8)) - out
        dz = {'o': fc['brow_out'], 'm': fc['brow_mid'], 'i': fc['brow_in']}[w]
        path.append((x, y, z + dz + fc['brow_mid'] * (0.6 if w == 'o' else 0.8 if w == 'i' else 0)))
    path = np.array(path)
    creases = np.array([0.24, 0.43, 0.62, 0.80])
    def shape(t, a):
        return 1 - sum(0.10 * np.exp(-((t - c) / 0.020) ** 2) for c in creases) * np.ones_like(a)
    P = tube(path, [0.10, 0.20, 0.245, 0.235, 0.205, 0.135], seg=10, rings=21, up=(0, -1, 0), shape=shape)
    t = np.concatenate([[0, 0], np.linspace(0, 1, 21), [1, 1]])
    cav = sum(0.75 * np.exp(-((t - c) / 0.022) ** 2) for c in creases)[:, None]
    a = np.arange(10) / 10 * TAU
    front = np.clip(np.cos(a) * .8 + np.sin(a) * (.6 if s > 0 else .6), 0, 1)[None]
    under = np.clip(-np.sin(a), 0, 1)[None]
    P = (P * (s, 1, 1)) + HC
    P = P if s > 0 else P[:, ::-1]
    b.grid(P, SKIN * 1.02, 'head', rim=0.55 * front ** 2 * (1 - cav), cav=np.clip(cav + 0.75 * under ** 1.5, 0, 1), wrap=True, uvscale=1.35, kind=4)

def build_antenna(b, fc, s):
    # his right one kinks sideways like a hook, his left one stands up (picture 01, front view)
    if s < 0:
        pts = [(-0.27, -0.42, .80), (-0.31, -.46, 1.02), (-0.37, -.52, 1.17), (-0.50, -.60, 1.16), (-0.60, -.66, 1.12)]
    else:
        pts = [(0.27, -0.42, .80), (0.33, -.46, .98), (0.43, -.50, 1.08), (0.45, -.52, 1.22), (0.44, -.55, 1.34)]
    pts = np.array(pts)
    k = np.linspace(0, 1, 5)[:, None] ** 1.5
    pts = pts + k * np.array([0.10 * s, 0, 0.0]) * abs(fc['ant']) + k * np.array([0, 0, 0.10 * fc['ant']])
    ring = lambda t, a: 1 + 0.10 * np.cos(t * 9 * TAU) * (t < .8) * np.ones_like(a)
    P = tube(pts, [.062, .050, .046, .046, .060, .082, .070], seg=6, rings=15, shape=ring)
    b.grid(P + HC, PLATE, 'antenna.L' if s > 0 else 'antenna.R', rim=0.25, wrap=True)


# ---------------------------------------------------------------- limbs
def limb(b, pts, radii, bone, mirror, col=LEG, seg=7, rings=6, rim_at=(), **k):
    P = tube(pts, radii, seg=seg, rings=rings, **k)
    n = len(P)
    t = np.linspace(0, 1, n)
    rim = sum(0.8 * np.exp(-((t - c) / 0.05) ** 2) for c in rim_at) if len(rim_at) else 0 * t
    cav = np.maximum(smooth(0.12, 0.0, t), smooth(0.9, 1, t)) * 0.6
    b.grid(P, col, bone, rim=np.asarray(rim)[:, None], cav=np.asarray(cav)[:, None], wrap=True, mirror=mirror)

def hand(b, wrist, direction, out, bone, mirror, size=1.0):
    d = np.asarray(direction, float); d /= np.linalg.norm(d)
    o = np.asarray(out, float); o = o - d * (o @ d); o /= np.linalg.norm(o)
    n = np.cross(d, o)
    w = np.asarray(wrist, float)
    limb(b, [w - d * .03, w + d * 0.10 * size, w + d * 0.21 * size], [.060 * size, .098 * size, .088 * size], bone, mirror, col=SKIN, seg=7, rings=4, flat=[.8, .62, .55], up=n)
    for k, (sp, ln) in enumerate(((-.085, .24), (-.005, .28), (.075, .24))):
        r = w + d * 0.19 * size + o * sp * size
        q = r + d * ln * .5 * size + o * sp * .35 * size + n * .02
        e = r + d * ln * .92 * size + o * sp * .5 * size + n * .10 * size
        limb(b, [r, q, e], [.040 * size, .041 * size, .034 * size, .024 * size], bone, mirror, col=SKIN, seg=5, rings=3)
    r = w + d * 0.08 * size - o * .08 * size
    limb(b, [r, r + d * .08 - o * .08 * size + n * .03, r + d * .17 * size - o * .09 * size + n * .07], [.036, .037, .024], bone, mirror, col=SKIN, seg=5, rings=3)

J = {}                                       # joints for the skeleton, his left side (+X)
def at(x, px, py):
    y, z = side(px, py)
    return np.array([x, y, z])

J['armA'] = [at(0.98, 630, 318), at(1.13, 612, 380), at(0.80, 562, 374), at(0.66, 545, 398)]
J['armB'] = [at(1.28, 668, 318), at(1.47, 684, 388), at(1.40, 632, 438), at(1.36, 614, 470)]
J['hip'], J['knee'] = at(0.90, 725, 432), at(1.36, 640, 545)
J['coil0'], J['coil1'] = at(1.12, 668, 556), at(0.50, 838, 532)
J['heel0'], J['ankle'], J['toe'] = at(0.50, 822, 532), at(0.80, 752, 645), at(1.22, 652, 662)

def build_limbs(b, rng):
    for mirror in (False, True):
        S = '.R' if mirror else '.L'
        for name, r in (('armA', 1.0), ('armB', 1.0)):
            s0, e0, w0, h0 = J[name]
            limb(b, [s0, (s0 + e0) / 2 + (0.02, 0, 0), e0], [.125 * r, .115 * r, .092 * r, .115 * r], name + '_up' + S, mirror, rim_at=(.93,))
            limb(b, [e0, (e0 + w0) / 2 + (0, 0, .015), w0], [.112 * r, .088 * r, .080 * r, .098 * r], name + '_low' + S, mirror, rim_at=(.06, .95))
            hand(b, w0, h0 - w0, (-1, -.15, .1) if name == 'armA' else (-.9, -.4, 0), name + '_hand' + S, mirror, 1.18)
        hip, knee = J['hip'], J['knee']
        shell = lambda t, a: 1 + 0.03 * np.cos(2 * a) + 0.05 * smooth(.80, .86, t) * np.ones_like(a)
        limb(b, [hip + (-.1, .12, .18), hip * .62 + knee * .38 + (.05, 0, .05), knee + (0, .02, .06)], [.36, .425, .40, .355, .33], 'thigh' + S, mirror, seg=12, rings=10, rim_at=(.86, .93), shape=shell)
        k0 = knee + (.02, .03, -.02)
        limb(b, [k0 + (0, 0, .10), k0 + (.0, .04, -.10), k0 + (-.02, .09, -.30)], [.30, .35, .31, .17], 'thigh' + S, mirror, seg=12, rings=6, rim_at=(.22,))
        # the spring: soft rings from the knee back to the shin
        c0, c1 = J['coil0'], J['coil1']
        turns = 5
        rings = turns * 4 + 1
        t = np.linspace(0, 1, rings)
        path = c0 + (c1 - c0) * t[:, None] + np.array([0, 0, 1.0]) * (0.10 * np.sin(math.pi * t))[:, None]
        wave = np.abs(np.sin(t * turns * math.pi)) ** 0.62
        R = np.interp(t, [0, .25, .75, 1], [.34, .40, .40, .27]) * (0.70 + 0.30 * wave)
        P = tube(None, R, seg=11, path=path, caps=(False, False))
        w = smooth(0.08, 0.92, t)
        b.grid(P, LEG * 1.05, {'thigh' + S: 1 - w, 'shin' + S: w}, rim=(0.85 * smooth(.75, 1, wave))[:, None], cav=(1 - smooth(0, .62, wave))[:, None], wrap=True, mirror=mirror)
        h0, an, toe = J['heel0'], J['ankle'], J['toe']
        limb(b, [h0 + (-.02, -.02, .12), h0 * .5 + an * .5 + (0, .05, .02), an + (0, 0, .06)], [.27, .33, .295, .25, .27], 'shin' + S, mirror, seg=10, rings=8, rim_at=(.10, .95))
        limb(b, [an + (-.03, .16, -.06), an + (.05, -.10, -.05), an * .52 + toe * .48 + (0, 0, .02)], [.20, .265, .27, .235], 'foot' + S, mirror, seg=10, rings=7, flat=[.9, 1, .92, .8], rim_at=(.62,))
        fd = toe - an; fd[2] = 0; fd /= np.linalg.norm(fd)
        sd = np.array([-fd[1], fd[0], 0.0])
        for off, ln in ((-.24, .0), (.0, .07), (.24, .0)):
            r = an * .50 + toe * .50 + sd * off * .8 + (0, 0, .0)
            q = r + fd * (.26 + ln) + sd * off * .45 + (0, 0, .02)
            r[2], q[2] = .185, .165
            limb(b, [r, (r + q) / 2 + (0, 0, .045), q], [.14, .175, .180, .15], 'foot' + S, mirror, seg=8, rings=5, rim_at=(.85,))
            cone(b, q - fd * .03 + (0, 0, .015), q + fd * .36 + sd * off * .25 + (0, 0, -.15), .125, 'foot' + S, col=CLAW, seg=6, rings=5, bend=(0, 0, .075), mirror=mirror, kind=3)
        for f, sidev in ((.18, .9), (.42, 1.0), (.68, .95), (.85, .9)):              # stiff hairs on the shin
            p = h0 * (1 - f) + an * f + np.array([-.12 * sidev, .24, .0])
            cone(b, p, p + (-.07, .17, .05), .020, 'shin' + S, mirror=mirror)

def build_body(b, rng):
    n, m = 45 * min(HI, 3), 13 * min(HI, 3)
    phi = np.linspace(0, TAU, n, endpoint=False)
    lam = np.linspace(-math.pi / 2, math.pi / 2, m)
    PH, LA = np.meshgrid(phi, lam)
    deg = np.degrees(PH) % 360
    belly = smooth(178, 192, deg) * smooth(322, 308, deg)
    g = (deg - 196) / 18.0 + 0.10 * np.cos(LA * 5)
    edge = np.exp(-((g - np.round(g)) / 0.10) ** 2)
    r = core_r(PH) - 0.075 * edge * belly + 0.05 * np.cos((g - np.round(g)) * math.pi) * belly
    P = fan(PH, LA, r, 1.33, 0.20)
    lump = (np.sin(PH * 23 + LA * 9) * np.sin(LA * 13 - PH * 5) * .5 + .5) ** 2
    C = BELLY + (BELLY_L - BELLY) * (0.75 * lump * np.cos((g - np.round(g)) * math.pi) ** 2)[..., None]
    C = C * belly[..., None] + SHADE * (1 - belly[..., None])
    b.grid(P, C, 'body', cav=edge * belly * .9, rim=.30 * np.exp(-((g - np.round(g) + .22) / .12) ** 2) * belly, wrap=True)
    for i, (rear, front, lm, R, W, drop) in enumerate(PLATES):
        plate(b, front, rear, lm, R, W, drop, rng, nu=21)
        k = 7 if i else 4                                         # stiff hairs standing out of the plates
        for u in np.linspace(-.82, .82, k) + rng.uniform(-.06, .06, k):
            ph = math.radians(rear + (front - rear) * rng.uniform(.16, .34))
            la = u * math.radians(lm)
            p0, p1 = fan(np.array(ph), np.array(la), R + .03, W, drop), fan(np.array(ph - .13), np.array(la * 1.05), R + .03 + rng.uniform(.22, .32), W + .2, drop)
            cone(b, p0, p1, .021, 'body', bend=rng.normal(0, .015, 3))
    # collar under the chin: two slabs side by side, then a bib with a point in the middle
    for s in (1, -1):
        plate(b, 170, 193, 28, 1.42, 1.42, .0, rng, nu=13, lam_mid=s * math.radians(30.5), corner=.25, thick=.115, tilt=.30)
    plate(b, 184, 208, 64, 1.24, 1.40, .0, rng, nu=19, thick=.08, point=.13, tilt=.22)
    for s in (1, -1):                                             # shoulder pieces hanging beside the head
        plate(b, 124, 152, 18, 1.86, 1.50, .55, rng, nu=13, lam_mid=s * math.radians(63), corner=.75, thick=.11)

def build(fc):
    rng = np.random.default_rng(1348)
    b = Builder()
    build_body(b, rng)
    build_limbs(b, rng)
    build_head(b, fc)
    return b


# ---------------------------------------------------------------- texture space
def pack(parts, pad=0.035):
    """Lays every grid out as a rectangle on shelves, as large as will fit in the square."""
    boxes = []
    for i, (_, _, w, h) in enumerate(parts):
        turn = h > w
        boxes.append((i, max(w, h), min(w, h), turn))
    boxes.sort(key=lambda q: -q[2])
    lo, hi = 2.0, 60.0
    best = None
    for _ in range(40):
        S = (lo + hi) / 2
        x = y = row = 0.0
        place, ok = {}, True
        for i, w, h, turn in boxes:
            if w + 2 * pad > S:
                ok = False; break
            if x + w + 2 * pad > S:
                x, y, row = 0.0, y + row, 0.0
            if y + h + 2 * pad > S:
                ok = False; break
            place[i] = (x + pad, y + pad, turn)
            x += w + 2 * pad
            row = max(row, h + 2 * pad)
        if ok:
            hi, best = S, (S, place)
        else:
            lo = S
    return best


# ---------------------------------------------------------------- into Blender
def make_mesh(name='Flea', only=None, ref=None):
    import bpy
    b = build(NEUTRAL)
    V = np.concatenate(b.v)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], b.f)
    S, place = pack((ref or b).parts)
    uv = np.array(b.uv, float)
    for i, (start, count, w, h) in enumerate(b.parts):
        x, y, turn = place[i]
        q = uv[start:start + count]
        if ref:
            q = q / (w, h) * ref.parts[i][2:]
            w, h = ref.parts[i][2:]
        if turn:
            q = np.stack([q[..., 1], w - q[..., 0]], -1)
        uv[start:start + count] = (q + (x, y)) / S
    layer = me.uv_layers.new(name='UVMap')
    layer.data.foreach_set('uv', uv.reshape(-1))
    def attr(n, kind, data, field):
        a = me.attributes.new(n, kind, 'POINT')
        a.data.foreach_set(field, np.asarray(data, float).reshape(-1))
    col = np.concatenate(b.col)
    attr('col', 'FLOAT_VECTOR', col, 'vector')
    attr('eye', 'FLOAT_VECTOR', np.concatenate(b.eye), 'vector')
    attr('rest', 'FLOAT_VECTOR', V, 'vector')
    attr('rim', 'FLOAT', np.concatenate(b.rim), 'value')
    attr('cav', 'FLOAT', np.concatenate(b.cav), 'value')
    attr('kind', 'FLOAT', np.concatenate(b.kind), 'value')
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me)
    for bone, vs in b.w.items():
        g = ob.vertex_groups.new(name=bone)
        for i, w in vs:
            g.add([i], w, 'REPLACE')
    ob.shape_key_add(name='Basis')
    shapes = {'neutral': NEUTRAL, **FACES}
    for k, fc in shapes.items():
        if k == 'neutral' or (only is not None and k not in only):
            continue
        key = ob.shape_key_add(name=k, from_mix=False)
        key.data.foreach_set('co', np.concatenate(build(fc).v).reshape(-1))
        key.value = 0
    return ob, S, b

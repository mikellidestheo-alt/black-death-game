"""Props from pictures 23 to 28 and 31, in five sets. Each object is a function that builds round (0, 0, 0). One unit is 27.5 cm, as for the people."""
import importlib
import shapes
importlib.reload(shapes)
from shapes import *

OAK, DARK, PALE = '#5e4029', '#42301f', '#8a6a44'
IRON, BRASS, STRAW, CLOTHC = '#4d4a4b', '#a8812f', '#b8944a', '#8e8263'

def ring(r, z, n=24, ry=None):
    a = np.linspace(0, TAU, n + 1)
    return np.stack([np.cos(a) * r, np.sin(a) * (ry or r), np.full(n + 1, z, float)], -1)

def loop(r0, r1, h, lean=0.0, n=14):
    a = np.linspace(0, math.pi, n)
    return np.stack([np.cos(a) * r0, np.sin(a) * lean, r1 + np.sin(a) * h], -1)

def staves(b, prof, n, col=OAK, at=(0, 0, 0)):
    """Barrel, bucket or mug wall: every fourth column sinks to make the gaps between boards."""
    m = n * 4
    a = np.arange(m) / m * TAU
    gap = np.where(np.arange(m) % 4 == 0, .955, 1.0)
    jit = np.repeat(rng.normal(0, .012, n), 4)
    P = np.stack([np.stack([np.cos(a) * r * (gap + jit), np.sin(a) * r * (gap + jit), np.full(m, z, float)], -1) for r, z in prof]) + np.asarray(at, float)
    E = np.stack([np.cos(a)[None].repeat(len(prof), 0) * 9, np.sin(a)[None].repeat(len(prof), 0) * 9, P[..., 2] * .5], -1)
    C = rgb(col) * np.repeat(rng.uniform(.75, 1.25, n), 4)[None, :, None]
    b.grid(P, np.broadcast_to(C, P.shape).copy(), 'o', wrap=True, kind=WOOD, eye=E, cav=np.broadcast_to((np.arange(m) % 4 == 0) * .85, P.shape[:2]).copy())

def basket(b, r0, r1, h, rows=8, seg=24, col='#8f6a38', at=(0, 0, 0), axis=None):
    a = np.arange(seg) / seg * TAU
    out = []
    zz = np.linspace(0, h, rows * 2)
    for side in (1, -1):
        for j, z in enumerate(zz if side > 0 else zz[::-1]):
            q = z / h
            r = r0 + (r1 - r0) * math.sin(q * math.pi * .5) - (0 if side > 0 else .10)
            wv = 1 + (.035 * np.where((np.arange(seg) // 2 + j // 2) % 2 == 0, 1, -1) if side > 0 else 0)
            out.append(np.stack([np.cos(a) * r * wv, np.sin(a) * r * wv, np.full(seg, max(z, .02 if side > 0 else .12), float)], -1))
    P = np.stack([out[0] * (.02, .02, 1)] + out + [out[-1] * (.02, .02, 1)])
    if axis is not None:
        P = P @ np.asarray(axis, float).T
    n = len(P); cav = np.zeros((n, seg)); cav[n // 2:] = .55; cav[1:n // 2] = np.where((np.arange(seg) // 2 + (np.arange(1, n // 2) // 2)[:, None]) % 2 == 0, 0, .35)
    b.grid(P + np.asarray(at, float), rgb(col), 'o', wrap=True, kind=HAIR_K, cav=cav, rim=.2)
    R = ring(r1 - .04, h, seg); R = R if axis is None else R @ np.asarray(axis, float).T
    rope(b, R + np.asarray(at, float), .085, col, rings=seg * 2)

def straw(b, c, spread, n, ln=.8, r=.022, up=.1, col=STRAW):
    for _ in range(n):
        a = rng.uniform(0, TAU); p = np.asarray(c, float) + rng.normal(0, 1, 3) * np.asarray(spread, float)
        d = np.array([math.cos(a), math.sin(a), rng.uniform(-.2, .5) * up * 5]) * ln * rng.uniform(.4, 1)
        cone(b, p, p + d, r, col, seg=3, rings=2)

def sheet(b, X, Y, Z, col, kind=CLOTH, thick=.05, cav=0.0, cols=None):
    """A closed thin cloth from three matching grids."""
    P = np.stack(np.broadcast_arrays(X, Y, Z), -1).astype(float)
    n, m = P.shape[:2]
    lo = P - (0, 0, thick)
    ringed = np.concatenate([P, lo[:, ::-1]], 1)
    C = rgb(col) if cols is None else np.concatenate([cols, cols[:, ::-1]], 1)
    cv = cav if np.ndim(cav) == 0 else np.concatenate([cav, cav[:, ::-1]], 1)
    b.grid(ringed, C, 'o', wrap=True, kind=kind, cav=cv)

# ---------------------------------------------------------------- house
def bed(b):
    for x in (-2.1, 2.1):
        beam(b, (x, 3.7, 0), (x, 3.7, 4.1 + .2 * (x > 0)), .46, .46, OAK, rough=.03); beam(b, (x, -3.7, 0), (x, -3.7, 2.35), .46, .46, OAK, rough=.03)
        beam(b, (x, -3.6, 1.25), (x, 3.6, 1.25), .22, .8, OAK, rough=.03, rings=6)
    for i in range(5):
        x = -1.64 + i * .82
        beam(b, (x, 3.72, .9), (x, 3.72, 3.45 + rng.uniform(-.1, .1)), .76, .16, OAK, up=(0, 1, 0)); beam(b, (x, -3.72, .5), (x, -3.72, 1.95 + rng.uniform(-.08, .08)), .76, .16, OAK, up=(0, 1, 0))
    beam(b, (-2.1, 3.62, 3.3), (2.1, 3.62, 3.3), .22, .34, OAK, up=(0, 1, 0))
    u, v = np.meshgrid(np.linspace(-1, 1, 11), np.linspace(-1, 1, 17))
    Z = 1.62 + .22 * (1 - u ** 4) * (1 - v ** 6) + rng.normal(0, .045, u.shape)
    sheet(b, u * 1.95, v * 3.55, Z, STRAW, HAIR_K, .5)
    straw(b, (0, 0, 1.75), (.9, 1.7, .03), 130, .7)
    for s in (-1, 1):
        straw(b, (1.95 * s, 0, 1.62), (.06, 1.7, .05), 34, .6, up=-.2)
def pillow(b):
    u, v = np.meshgrid(np.linspace(-1, 1, 13), np.linspace(-1, 1, 11))
    t = np.sqrt(np.clip((1 - u ** 4) * (1 - v ** 4), 0, 1))
    X, Y = u * 1.35 * (1 - .06 * v ** 2), v * .85 * (1 - .06 * u ** 2)
    top = np.stack([X, Y, .30 + .34 * t + .03 * np.sin(u * 6 + v * 4)], -1); bot = np.stack([X, Y, .28 - .26 * t], -1)
    b.grid(np.concatenate([top, bot[:, ::-1]], 1), rgb('#b9ab8c'), 'o', wrap=True, cav=.1)
def stool(b):
    lathe(b, [(0, 1.30), (.98, 1.30), (1.06, 1.40), (1.05, 1.56), (.96, 1.62), (0, 1.62)], OAK, WOOD, grain=True, seg=14, wob=.02, rim=[0, .2, .5, .5, .2, 0])
    for k in range(4):
        a = k * TAU / 4 + .5; pipe(b, [(.6 * math.cos(a), .6 * math.sin(a), 1.35), (.86 * math.cos(a), .86 * math.sin(a), .65), (.95 * math.cos(a), .95 * math.sin(a), 0)], [.17, .20, .15], OAK, seg=7, rings=6)
def table(b):
    for i in range(5):
        y = -1.16 + i * .58; beam(b, (-2.7 - rng.uniform(0, .1), y, 2.55), (2.7 + rng.uniform(0, .1), y, 2.55), .55, .24, OAK, rough=.02, rings=6)
    for x in (-2.0, 2.0):
        for y in (-.95, .95):
            beam(b, (x * 1.12, y * 1.1, 0), (x, y * .9, 2.45), .36, .36, DARK)
        beam(b, (x, -1.1, 2.28), (x, 1.1, 2.28), .3, .3, DARK)
        beam(b, (x * 1.07, -.95, .75), (x * 1.07, .95, .75), .24, .24, DARK)
    beam(b, (-2.1, 0, .75), (2.1, 0, .75), .24, .24, DARK)
def cauldron(b):
    lathe(b, [(0, .12), (.55, .16), (1.05, .55), (1.16, 1.05), (1.0, 1.5), (.94, 1.62), (1.08, 1.72), (1.04, 1.80), (.90, 1.72), (.86, 1.55), (.80, 1.2), (0, 1.18)], IRON, METAL, seg=18, wob=.01, rim=[0, 0, 0, 0, .1, .1, .5, .5, .2, 0, 0, 0], cav=[0] * 9 + [.4, .6, .5])
    for k in range(3):
        a = k * TAU / 3; pipe(b, [(.7 * math.cos(a), .7 * math.sin(a), .4), (.85 * math.cos(a), .85 * math.sin(a), 0)], [.15, .10], IRON, METAL, seg=6, rings=4)
    pipe(b, loop(1.08, 1.6, 1.25), [.06, .06], IRON, METAL, seg=6, rings=16)
def bowl(b):
    lathe(b, [(0, 0), (.32, 0), (.62, .22), (.76, .52), (.70, .54), (.55, .28), (0, .12)], '#6f4a2a', WOOD, grain=True, seg=16, wob=.015, rim=[0, 0, 0, .5, .4, 0, 0], cav=[.5, .3, 0, 0, 0, .3, .4])
def jug(b):
    lathe(b, [(0, 0), (.42, 0), (.70, .45), (.74, .85), (.56, 1.35), (.36, 1.62), (.42, 1.86), (.36, 1.86), (.28, 1.6), (0, 1.5)], '#8a5a30', CLAY, seg=18, wob=.01, rim=[0, 0, 0, 0, 0, 0, .6, .3, 0, 0], cav=[.6, .3, 0, 0, 0, .2, 0, 0, .6, .8])
    pipe(b, [(.34, 0, 1.70), (.82, 0, 1.66), (.92, 0, 1.2), (.66, 0, .85)], [.09, .08], '#8a5a30', CLAY, seg=7, rings=10)
def candle(b):
    lathe(b, [(0, .0), (.30, .0), (.42, .10), (.38, .14), (0, .10)], IRON, METAL, seg=12, rim=.3)
    lathe(b, [(.0, .10), (.22, .10), (.23, .3), (.20, .7), (.21, .98), (.15, .99), (0, .93)], '#d9b678', WET, seg=12, wob=.06)
    for a in (0.4, 1.9, 3.3, 4.6):
        l = rng.uniform(.25, .6); c, s = math.cos(a), math.sin(a)
        pipe(b, [(.19 * c, .19 * s, .97), (.24 * c, .24 * s, .97 - l * .6), (.23 * c, .23 * s, .97 - l)], [.045, .06, .05], '#d9b678', WET, seg=6, rings=5)
    pipe(b, [(0, 0, .92), (.01, 0, 1.12)], [.02, .015], '#1d1510', LEATHER, seg=5, rings=3)
def broom(b):
    pipe(b, [(0, 0, 1.6), (.08, 0, 3.2), (-.06, .05, 4.9)], [.10, .11, .09], PALE, seg=7, rings=10)
    for _ in range(70):
        a, r = rng.uniform(0, TAU), rng.uniform(.02, .2); q = np.array([math.cos(a) * r, math.sin(a) * r, 1.95])
        cone(b, q, (math.cos(a) * r * 3.2, math.sin(a) * r * 3.2, rng.uniform(0, .2)), .05, STRAW, bend=(math.cos(a) * .1, math.sin(a) * .1, 0), seg=4)
    for z in (1.55, 1.68):
        rope(b, ring(.24, z, 14), .05, rings=16)
def bucket(b):
    staves(b, [(.02, .10), (.68, .10), (.70, 0), (.88, 1.45), (.80, 1.45), (.64, .22), (.02, .2)], 11)
    for r, z in ((.75, .32), (.84, 1.15)):
        hoop(b, r, z, .05, h=.09)
    rope(b, loop(.86, 1.35, .95), .06)
def chest(b):
    for i in range(3):
        z = .32 + i * .52
        for y in (-1.0, 1.0):
            beam(b, (-1.6, y, z), (1.6, y, z), .16, .50, OAK, up=(0, 0, 1))
        for x in (-1.6, 1.6):
            beam(b, (x, -1, z), (x, 1, z), .16, .50, OAK)
    a = np.linspace(0, math.pi, 9)
    for i in range(8):
        c = (a[i] + a[i + 1]) / 2; q = (math.cos(c) * .98, 1.62 + math.sin(c) * .72)
        beam(b, (-1.66, q[0], q[1]), (1.66, q[0], q[1]), .44, .14, OAK, up=(0, math.cos(c) * .72, math.sin(c)))
    for x in (-1.6, 1.6):                                                    # closes the round ends of the lid
        for k, w in ((0, 1.7), (1, 1.2)):
            beam(b, (x, -w / 2, 1.78 + k * .30), (x, w / 2, 1.78 + k * .30), .12, .32, OAK)
    for x in (-1.2, 0, 1.2):
        P = [(x, 1.12, .1), (x, 1.14, 1.6)] + [(x, math.cos(t) * 1.10, 1.62 + math.sin(t) * .84) for t in np.linspace(.1, math.pi - .1, 9)] + [(x, -1.14, 1.6), (x, -1.12, .1)]
        pipe(b, P, [.17, .17], '#6b4a38', METAL, seg=8, rings=20, flat=[.35, .35], up=(1, 0, 0))
    beam(b, (0, -1.24, 1.1), (0, -1.24, 1.75), .42, .14, IRON, METAL, up=(0, 1, 0))

# ---------------------------------------------------------------- physician's kit and the cure tray
def tray(b):
    for i in range(5):
        y = -1.9 + i * .95; beam(b, (-3.6, y, .12), (3.6, y, .12), .93, .20, '#6a4527', rings=6)
    for y in (-2.45, 2.45):
        beam(b, (-3.8, y, .38), (3.8, y, .38), .26, .72, '#6a4527', rings=6)
    for x in (-3.7, 3.7):
        beam(b, (x, -2.4, .38), (x, 2.4, .38), .26, .72, '#6a4527', rings=5)
        pipe(b, [(x * 1.03, -.7, .5), (x * 1.12, -.55, .5), (x * 1.12, .55, .5), (x * 1.03, .7, .5)], [.07, .07], IRON, METAL, seg=6, rings=12)
        for y in (-2.45, 2.45):
            beam(b, (x * 1.005, y, .02), (x * 1.005, y, .80), .46, .46, '#6d6a68', METAL, edge=1)
def brazier(b):
    lathe(b, [(0, .42), (.45, .42), (.78, .75), (.84, 1.05), (.92, 1.12), (.80, 1.10), (.70, .85), (0, .80)], '#4b4240', METAL, seg=18, rim=[0, 0, 0, .3, .8, .4, 0, 0], cav=[0] * 6 + [.4, .4])
    for k in range(3):
        a = k * TAU / 3 + .3; pipe(b, [(.6 * math.cos(a), .6 * math.sin(a), .6), (.78 * math.cos(a), .78 * math.sin(a), .25), (.92 * math.cos(a), .92 * math.sin(a), 0)], [.11, .09, .12], '#4b4240', METAL, seg=6, rings=6)
    for _ in range(12):
        a, r = rng.uniform(0, TAU), rng.uniform(0, .5); pipe(b, [(r * math.cos(a), r * math.sin(a), .8), (r * math.cos(a) + .02, r * math.sin(a), .95)], [.13, .08], '#2a1c17' if rng.random() < .6 else '#a8401a', CLAY, seg=5, rings=3)
    straw(b, (0, 0, 1.05), (.22, .22, .05), 50, .7, .025, .15, '#6a6a34')
def cross(b):
    beam(b, (0, -1.2, .16), (0, 1.0, .16), .42, .28, PALE, rough=.04); beam(b, (-.75, .32, .24), (.75, .32, .24), .40, .28, PALE, rough=.04)
    for s in (1, -1):
        for d in (-.07, .07):
            pipe(b, [(-.32, .32 - .34 * s + d, .05), (-.1, .32 - .1 * s + d, .43), (.1, .32 + .1 * s + d, .43), (.32, .32 + .34 * s + d, .05)], [.035, .035], '#5a2f1e', LEATHER, seg=5, rings=8)
def bleeding_bowl(b):
    lathe(b, [(0, 0), (.5, 0), (.45, .15), (.80, .35), (1.05, .85), (1.10, 1.02), (.98, 1.0), (.75, .52), (0, .34)], BRASS, METAL, seg=22, rim=[0, .3, 0, 0, .2, .9, .5, 0, 0], cav=[.5, .2, .4, 0, 0, 0, 0, .3, .3])
    for k in range(9):
        a = k * TAU / 9; pipe(b, [(.92 * math.cos(a), .92 * math.sin(a), .58), (1.03 * math.cos(a), 1.03 * math.sin(a), .60)], [.13, .06], BRASS, METAL, seg=7, rings=3, rim=.4)
def knife(b):
    P = []
    for t in np.linspace(0, 1, 9):
        w = .30 * (1 - t ** 2.6) + .015; y = -.15 - 1.55 * t
        P.append([(-w * .45, y, .14), (0, y, .19), (w, y, .14), (0, y, .09)])
    b.grid(np.array(P), rgb('#8f9093'), 'o', wrap=True, kind=METAL, rim=np.array([0, .1, 1, .1])[None])
    pipe(b, [(0, -.22, .15), (0, .2, .16), (0, .9, .18), (0, 1.35, .15)], [.17, .15, .19, .17], '#7a4a26', seg=8, rings=9, flat=[.7] * 4)
    hoop(b, .16, 0, .04, h=.08, at=(0, -.12, .15), axis=np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))
def vinegar(b):
    lathe(b, [(0, 0), (.45, 0), (.68, .3), (.70, .65), (.45, 1.08), (.22, 1.25), (.20, 1.55), (.27, 1.62), (.20, 1.66), (0, 1.60)], '#2f6b3c', WET, seg=16, wob=.03, rim=[0, 0, 0, 0, 0, 0, 0, .3, 0, 0])
    lathe(b, [(0, 1.58), (.17, 1.58), (.20, 1.90), (0, 1.92)], '#a07a4a', CLAY, seg=10)
    lathe(b, [(0, 0), (.28, 0), (.46, .28), (.40, .29), (.30, .16), (0, .14)], '#a08c74', CLAY, at=(.95, -.55, 0), seg=14, rim=[0, 0, .5, .3, 0, 0])
    lathe(b, [(0, .19), (.31, .19), (.24, .23), (0, .24)], '#c9ced2', WET, at=(.95, -.55, 0), seg=12, wob=.05)
def key(b):
    pipe(b, [(0, .3, .12), (0, -1.25, .12)], [.10, .09], '#6a4433', METAL, seg=8, rings=6)
    a = np.linspace(0, TAU, 17)
    for cx, cy, r in ((-.24, .66, .26), (.24, .66, .26), (0, 1.0, .24)):
        pipe(b, np.stack([cx + np.cos(a) * r, cy + np.sin(a) * r, np.full(17, .12)], -1), [.075, .075], '#6a4433', METAL, seg=6, rings=17)
    for y, w in ((-.82, .42), (-1.12, .50)):
        beam(b, (0, y, .12), (w, y, .12), .17, .12, '#6a4433', METAL, up=(0, 0, 1))
def flask(b):
    lathe(b, [(0, .06), (.55, .08), (.85, .5), (.86, .95), (.55, 1.45), (.25, 1.75), (.22, 2.2), (.34, 2.3), (.26, 2.32), (0, 2.25)], '#b8872e', WET, seg=18, cols=['#c98e25', '#c98e25', '#c98e25', '#d19a35', '#a9b9a4', '#a9b9a4', '#a9b9a4', '#c3d2c4', '#8fa08f', '#5a6a5a'])
    basket(b, .66, .98, .95, 5, 22)
    pipe(b, [(.28, 0, 2.15), (.8, 0, 2.05), (1.05, 0, 1.5), (.95, 0, .9)], [.07, .07], '#8f6a38', HAIR_K, seg=6, rings=12)
def herbs(b):
    for i in range(34):
        a, r = rng.uniform(0, TAU), rng.uniform(.1, .7); top = np.array([math.cos(a) * r, math.sin(a) * r * .6, 1.5 + rng.uniform(0, .7)])
        cone(b, (math.cos(a) * .08, math.sin(a) * .08, .3), top, .03, '#6a7240', seg=3, rings=3)
        c = ['#6d5a86', '#5f7a48', '#8a8848', '#4f6a40'][i % 4]
        for k in range(4):
            q = top - (top - (0, 0, .3)) * .11 * k; d = rng.normal(0, .14, 3); cone(b, q, q + d + (0, 0, .16), .07, c, seg=4)
    for i in range(14):
        a = rng.uniform(0, TAU); cone(b, (0, 0, .45), (math.cos(a) * .24, math.sin(a) * .2, -.25), .035, '#9a8a50', seg=3, rings=2)
    for z in (.36, .44):
        rope(b, ring(.14, z, 10), .04, rings=12)
def bag(b):
    u, v = np.meshgrid(np.linspace(0, 1, 21), np.linspace(0, 1, 11), indexing='xy')
    a = u * TAU
    P = np.stack([np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .6 * (1.35 - .15 * v), np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6 * (.72 - .22 * v) * (1 + .12 * np.sin(v * 3)), v * 1.75 + .03 * np.sin(a * 5 + v * 6)], -1)[:, :-1]
    b.grid(np.concatenate([P[:1] * (.02, .02, 1), P, P[-1:] * (.02, .02, 1)]), rgb('#5a3022'), 'o', wrap=True, kind=LEATHER, cav=.05)
    x = np.linspace(-1.30, 1.30, 9)[None]; t = np.linspace(0, 1, 9)[:, None]
    Y = .45 - 1.32 * smooth(0, .45, t) - .04 * np.sin(x * 4); Z = 1.80 + .10 * np.sin(np.clip(t * 2.4, 0, 1) * math.pi) - 1.05 * smooth(.35, 1, t)
    sheet(b, np.broadcast_to(x, (9, 9)), np.broadcast_to(Y, (9, 9)), np.broadcast_to(Z, (9, 9)), '#66382a', LEATHER, .09)
    for q in (-.6, .6):
        beam(b, (q, -.98, 1.15), (q, -.96, .35), .2, .08, '#3f2118', LEATHER, up=(0, 1, 0)); beam(b, (q - .17, -1.03, .75), (q + .17, -1.03, .75), .3, .08, BRASS, METAL, up=(0, 0, 1))
    pipe(b, [(-1.2, 0, 1.5), (-1.0, .1, 2.6), (0, .15, 3.0), (1.0, .1, 2.6), (1.2, 0, 1.5)], [.10, .10], '#3f2118', LEATHER, seg=6, rings=16, flat=[.4, .4])
def purse(b):
    lathe(b, [(0, 0), (.5, .05), (.72, .4), (.55, .85), (.22, 1.08), (.34, 1.32), (.26, 1.30), (0, 1.1)], '#6a3a26', LEATHER, seg=16, wob=.06, rim=[0, 0, 0, 0, 0, .5, 0, 0], cav=[.4, 0, 0, 0, .7, 0, .4, .6]); rope(b, ring(.25, 1.08, 12), .05, rings=14)
    for i in range(7):
        a = i * .9; r = .85 + .25 * (i % 3) / 2; lathe(b, [(0, 0), (.17, 0), (.19, .03), (.17, .06), (0, .06)], '#b9b2a2', METAL, at=(math.cos(a) * r, math.sin(a) * r, .0 + .06 * (i % 2)), seg=10, rim=.4)
def basket_big(b):
    basket(b, .82, 1.12, 1.15, 7, 24); rope(b, loop(1.08, 1.12, 1.5), .10, '#8f6a38')

# ---------------------------------------------------------------- market
def stall(b):
    for x in (-3.0, 3.0):
        beam(b, (x, 1.3, 0), (x, 1.35, 7.6), .36, .36, OAK, rings=7, rough=.03); beam(b, (x, -1.5, 0), (x, -1.5, 6.6), .34, .34, OAK, rings=7, rough=.03)
        beam(b, (x, -1.7, 6.55), (x, 1.5, 7.5), .28, .28, OAK)
    for y, z in ((-1.55, 6.65), (1.4, 7.6)):
        beam(b, (-3.4, y, z), (3.4, y, z), .28, .28, OAK, rings=6)
    for i in range(3):
        y = -1.65 + i * .62; beam(b, (-3.3, y, 2.95), (3.3, y, 2.95), .60, .22, OAK, rings=6)
    for i in range(9):
        x = -2.8 + i * .7; beam(b, (x, -1.75, .15), (x, -1.75, 2.8 + rng.uniform(-.1, .05)), .64, .13, OAK, up=(0, 1, 0))
    beam(b, (-3, 1.15, 4.6), (3, 1.15, 4.6), .8, .18, OAK, rings=5)
    u, v = np.meshgrid(np.linspace(-1, 1, 33), np.linspace(0, 1, 13))
    Y = 1.7 - 4.1 * v; Z = 7.86 - 1.0 * v - .34 * np.sin(v * math.pi) * (1 - .3 * np.cos(u * 6)) - np.where(v > .85, (v - .85) * 5.0, 0) * (1 + .3 * np.sin(u * 19)); Z -= .05 * np.sin(u * 14 + v * 3)
    st = (np.floor((u + 1) * 4.99) % 2 == 0)[..., None]
    sheet(b, u * 3.55, Y, Z, CLOTHC, CLOTH, .05, cols=np.where(st, rgb('#4b4238'), rgb('#a59674')))
def handcart(b, cover=False):
    w, l = 1.45, 2.5
    for i in range(4):
        x = -w + .36 + i * .72; beam(b, (x, -l, 1.75), (x, l, 1.75), .69, .18, OAK, rings=6)
    for s in (-1, 1):
        for k in range(2):
            beam(b, (s * w, -l, 2.05 + k * .5), (s * w, l, 2.05 + k * .5), .16, .46, OAK, rings=6)
        for y in (-l + .1, 0, l - .1):
            beam(b, (s * (w + .1), y, 1.6), (s * (w + .1), y, 2.95), .22, .22, DARK)
        beam(b, (s * .95, l - .6, 1.6), (s * .8, -l - 3.1, 1.25), .2, .2, OAK, rings=8, bend=-.15)
        a = np.linspace(0, TAU, 25); c = np.array([s * (w + .42), .2, 1.35])
        P = np.stack([np.full(25, c[0]), c[1] + np.cos(a) * 1.25, c[2] + np.sin(a) * 1.25], -1)
        pipe(b, P, [.15, .15], OAK, seg=8, rings=25, up=(1, 0, 0)); pipe(b, (P - c) * 1.11 + c, [.045, .045], '#6d5a50', METAL, seg=6, rings=25, up=(1, 0, 0))
        for k in range(8):
            t = k * TAU / 8; pipe(b, [c, c + np.array([0, math.cos(t), math.sin(t)]) * 1.2], [.09, .07], OAK, seg=6, rings=3)
        pipe(b, [c - (.25, 0, 0), c + (.25, 0, 0)], [.26, .22], DARK, seg=9, rings=4)
    beam(b, (-w, l, 2.3), (w, l, 2.3), .16, .95, OAK); pipe(b, [(-w - .5, .2, 1.35), (w + .5, .2, 1.35)], [.12, .12], DARK, seg=7, rings=4)
    if cover:
        u, v = np.meshgrid(np.linspace(0, 1, 19), np.linspace(-1, 1, 15)); a = u * math.pi
        rib = .10 * np.cos(v * math.pi * 3); X = np.cos(a) * (1.75 + rib); Z = 2.45 + np.abs(np.sin(a)) ** .75 * (2.55 + rib) - .12 * np.sin(v * 7 + a * 3) * np.sin(a)
        P = np.stack([X, v * 2.75 + .1 * np.sin(a * 5), Z], -1); inn = (P - (0, 0, 2.4)) * (.95, 1, .95) + (0, 0, 2.4)
        cv = np.full(P.shape[:2], .02); b.grid(np.concatenate([P, inn[:, ::-1]], 1), rgb('#93866a'), 'o', wrap=True, cav=np.concatenate([cv, cv + .6], 1))
        for y in (-1.8, 0, 1.8):
            rope(b, np.stack([np.cos(np.linspace(0, math.pi, 13)) * 1.88, np.full(13, y), 2.4 + np.sin(np.linspace(0, math.pi, 13)) ** .75 * 2.72], -1), .06)
def cart(b): handcart(b)
def coveredcart(b): handcart(b, True)
def barrel(b):
    staves(b, [(.02, .12), (.95, .12), (1.0, 0), (1.16, .8), (1.24, 1.5), (1.16, 2.2), (1.0, 3.0), (.92, 3.0), (.92, 2.86), (.02, 2.86)], 14, '#7a5530')
    for r, z in ((1.03, .25), (1.18, .95), (1.18, 2.05), (1.03, 2.75)):
        hoop(b, r, z, .05, '#6a5f5a', h=.11)
def bread(b):
    for x, y, r, z in ((-.75, 0, .85, 0), (.72, .35, .75, 0), (.05, -.75, .62, 0)):
        lathe(b, [(0, z), (r * .8, z), (r, .26), (r * .93, .50), (r * .6, .72), (0, .80)], '#7d4a20', FOOD, at=(x, y, 0), seg=16, wob=.03, cols=['#9a6a34', '#9a6a34', '#8a5526', '#6f3f1a', '#6a3a18', '#7d4a20'])
        for k in (-1, 0, 1):
            pipe(b, [(x + k * r * .3 - .12, y - r * .45, .60), (x + k * r * .3, y, .79), (x + k * r * .3 + .12, y + r * .45, .60)], [.03, .07, .03], '#c79a58', FOOD, seg=5, rings=6)
def apples(b):
    basket(b, .82, 1.15, 1.2, 7, 24)
    for i in range(22):
        a, r = rng.uniform(0, TAU), rng.uniform(0, .82) ; c = np.array([math.cos(a) * r, math.sin(a) * r, 1.14 + .32 * (1 - r)]); lathe(b, [(0, .06), (.16, .0), (.26, .16), (.24, .34), (.10, .42), (0, .36)], ['#b0632a', '#9a8a34', '#a5452a'][i % 3], WET, at=c, seg=9)
    rope(b, loop(1.12, 1.15, 1.5), .10, '#8f6a38')
def baskets(b):
    basket(b, .82, 1.12, 1.2, 7, 24, at=(-1.0, .3, 0)); basket(b, .7, .95, .95, 6, 22, at=(.35, -.95, 0))
    c, s = math.cos(1.25), math.sin(1.25); basket(b, .72, 1.05, 1.3, 7, 24, at=(1.55, .2, .95), axis=np.array([[1, 0, 0], [0, c, -s], [0, s, c]]))
def cheese(b):
    for x, y, r, h, c in ((-.7, .2, .72, .5, '#c9a860'), (.62, .45, .66, .85, '#a8642a'), (.35, -.72, .60, .42, '#d19a3a')):
        lathe(b, [(0, .1), (r * .95, .1), (r, .2), (r, .1 + h * .9), (r * .93, .1 + h), (0, .1 + h)], c, FOOD, at=(x, y, 0), seg=18, rim=.2)
        lathe(b, [(0, 0), (r * 1.2, 0), (r * 1.2, .1), (0, .1)], OAK, WOOD, at=(x, y, 0), seg=14, grain=True)
def mug(b):
    staves(b, [(.02, .05), (.40, .05), (.42, 0), (.44, .55), (.42, 1.1), (.35, 1.1), (.34, .3), (.02, .28)], 9); lathe(b, [(0, .8), (.36, .8), (.36, .84), (0, .85)], '#7a4a1a', WET, seg=14)
    for z in (.2, .85):
        hoop(b, .44, z, .035, h=.06, seg=14)
    pipe(b, [(.42, 0, .92), (.80, 0, .90), (.82, 0, .35), (.42, 0, .28)], [.08, .08], OAK, seg=6, rings=10)
def cloth(b):
    for (y, z), c in (((-.55, .5), '#8a5a4a'), ((.55, .5), '#2f7470'), ((0, 1.36), '#b8741f')):
        t = np.linspace(0, 1, 40)[:, None]; r = .10 + .40 * t; a = t * TAU * 3.2; x = np.array([[-1.5, -1.45, 1.45, 1.5]])
        P = np.stack([np.broadcast_to(x, (40, 4)), np.broadcast_to(y + np.cos(a) * r, (40, 4)), np.broadcast_to(z + np.sin(a) * r, (40, 4))], -1); Q = P.copy(); Q[..., 1:] = (P[..., 1:] - (y, z)) * (1 - .055 / r[..., None]) + (y, z)
        b.grid(np.concatenate([P, Q[:, ::-1]], 1), rgb(c), 'o', wrap=True, cav=.05)
        for q in (-.7, .7):
            rope(b, np.stack([np.full(17, q), y + np.cos(np.linspace(0, TAU, 17)) * .53, z + np.sin(np.linspace(0, TAU, 17)) * .53], -1), .045)
def sack(b):
    lathe(b, [(0, 0), (.9, .02), (1.12, .5), (1.06, 1.15), (.75, 1.8), (.30, 2.1), (.52, 2.45), (.42, 2.45), (0, 2.1)], '#8b7550', CLOTH, seg=20, wob=.05, cav=[.6, .3, 0, 0, 0, .7, 0, .5, .8]); rope(b, ring(.34, 2.1, 14), .07, rings=20)
def crate(b):
    for z in (.35, 1.05, 1.75):
        for s in (-1, 1):
            beam(b, (-1.15, s * 1.05, z), (1.15, s * 1.05, z), .15, .62, OAK); beam(b, (s * 1.1, -1.1, z), (s * 1.1, 1.1, z), .15, .62, OAK)
    for i in range(4):
        beam(b, (-1.2, -.84 + i * .56, 2.12), (1.2, -.84 + i * .56, 2.12), .54, .13, OAK)
    for x in (-1.12, 1.12):
        for y in (-1.12, 1.12):
            beam(b, (x, y, 0), (x, y, 2.1), .22, .22, DARK)
    for s in (-1, 1):
        beam(b, (-1, s * 1.16, .2), (1, s * 1.16, 1.95), .08, .28, DARK)
def bale(b):
    u, v = np.meshgrid(np.linspace(0, 1, 29)[:-1], np.linspace(-1, 1, 13)); a = u * TAU; q = (1 - np.abs(v) ** 6 * .28)
    sq = lambda f: np.sign(f(a)) * np.abs(f(a)) ** .45; pinch = 1 - .10 * np.exp(-((np.abs(v) - .45) / .07) ** 2)
    P = np.stack([v * 1.9, sq(np.cos) * 1.05 * q * pinch, .92 + sq(np.sin) * .88 * q * pinch], -1); P += rng.normal(0, .02, P.shape); c = np.array([0, 0, .92])
    b.grid(np.concatenate([(P[:1] - c) * (1, .02, .02) + c, P, (P[-1:] - c) * (1, .02, .02) + c]), rgb('#a0825a'), 'o', wrap=True)
    for x in (-.86, .86):
        rope(b, np.stack([np.full(29, x), np.r_[P[6, :, 1], P[6, 0, 1]] * .98, .92 + (np.r_[P[6, :, 2], P[6, 0, 2]] - .92) * .98], -1), .075, rings=60)

# ---------------------------------------------------------------- burial, yard and field
def spade(b):
    pipe(b, [(0, 0, 1.5), (.03, 0, 3.2), (0, 0, 5.2)], [.13, .12, .13], '#7a5230', seg=8, rings=9); pipe(b, [(0, 0, 5.05), (0, 0, 5.4)], [.18, .16], '#7a5230', seg=8, rings=4)
    P = []
    for t in np.linspace(0, 1, 9):
        w = .62 * (1 if t < .55 else math.sqrt(max(0, 1 - ((t - .55) / .46) ** 2))) + .03; z = 1.75 - 1.7 * t
        P.append([(-w, -.05, z), (-w * .5, -.12, z), (0, -.15, z), (w * .5, -.12, z), (w, -.05, z), (w * .5, .02, z), (0, -.01, z), (-w * .5, .02, z)])
    b.grid(np.array(P), rgb('#5a5553'), 'o', wrap=True, kind=METAL, rim=np.array([1, 0, 0, 0, 1, 0, 0, 0])[None] * .9); pipe(b, [(0, -.06, 1.2), (0, -.02, 1.95)], [.20, .17], IRON, METAL, seg=8, rings=4)
def lantern(b):
    lathe(b, [(0, .15), (.72, .15), (.78, .05), (.70, 0), (0, 0)], IRON, METAL, seg=6, rim=.4); lathe(b, [(0, 2.1), (.80, 2.02), (.74, 2.18), (.42, 2.55), (.34, 2.55), (.30, 2.8), (0, 2.95)], IRON, METAL, seg=6, rim=.3)
    for k in range(6):
        a = k * TAU / 6; beam(b, (.64 * math.cos(a), .64 * math.sin(a), .1), (.64 * math.cos(a), .64 * math.sin(a), 2.08), .10, .10, IRON, METAL)
    lathe(b, [(0, .2), (.18, .2), (.17, .85), (0, .88)], '#e0c088', WET, seg=9); a = np.linspace(-.6, math.pi * 1.5, 14); pipe(b, np.stack([np.cos(a) * .24, np.zeros(14), 3.15 + np.sin(a) * .24], -1), [.05, .05], IRON, METAL, seg=6, rings=14)
def bell(b):
    lathe(b, [(0, .25), (.75, .1), (.84, 0), (.80, .14), (.62, .5), (.52, 1.0), (.36, 1.25), (0, 1.32)], '#6a6a4c', METAL, seg=20, rim=[0, 0, .9, .4, 0, 0, .1, 0], cav=[.8, .5, 0, 0, 0, 0, 0, 0]); pipe(b, [(0, 0, 1.25), (0, 0, 1.6), (0, 0, 2.1), (0, 0, 2.55)], [.13, .11, .19, .16], '#6a4324', seg=8, rings=9); lathe(b, [(0, -.12), (.12, -.05), (.10, .1), (0, .3)], IRON, METAL, seg=8)
def graveCross(b):
    beam(b, (0, 0, -.5), (.05, 0, 3.0), .36, .22, PALE, rough=.05, up=(0, 1, 0)); beam(b, (-.85, -.1, 2.15), (.85, -.1, 2.2), .22, .32, PALE, rough=.05); pipe(b, [(-.25, -.24, 1.95), (.25, -.24, 2.4)], [.05, .05], '#a98a58', HAIR_K, seg=5, rings=4); pipe(b, [(.25, -.24, 1.95), (-.25, -.24, 2.4)], [.05, .05], '#a98a58', HAIR_K, seg=5, rings=4)
def ropecoil(b):
    t = np.linspace(0, 1, 90); a = t * TAU * 5; r = 1.05 - .12 * np.sin(t * 31); rope(b, np.stack([np.cos(a) * r, np.sin(a) * r, .14 + t * .8 + .03 * np.sin(a * 2)], -1), .13, rings=130, seg=7)
def shroud(b):
    """A wrapped body. Only cloth is ever seen."""
    t = np.linspace(0, 1, 26); y = -3.1 + 6.2 * t; w = np.interp(t, [0, .04, .10, .2, .45, .7, .80, .87, .95, 1], [.05, .34, .42, .44, .66, .92, .90, .50, .48, .06]); h = np.interp(t, [0, .04, .1, .3, .7, .82, .92, 1], [.05, .42, .50, .36, .52, .44, .46, .06])
    a = np.arange(18) / 18 * TAU; wr = 1 + .035 * np.sin(t[:, None] * 60 + a[None] * 2) ; P = np.stack([np.cos(a)[None] * w[:, None] * wr, np.repeat(y[:, None], 18, 1), np.maximum(h[:, None] * .92 + np.sin(a)[None] * h[:, None] * wr, .02)], -1)
    b.grid(P, rgb('#a89b7e'), 'o', wrap=True, cav=np.abs(np.sin(t[:, None] * 60 + a[None] * 2)) * .18)
    for q in (.13, .42, .66, .85):
        i = int(q * 25); rope(b, np.vstack([P[i], P[i][:1]]) * (1.03, 1, 1.03), .055, rings=26)
def well(b):
    n = 13
    for row in range(4):
        for k in range(n):
            a = (k + .5 * (row % 2)) * TAU / n; r = 1.75; c = np.array([math.cos(a) * r, math.sin(a) * r, .33 + row * .56]); T = np.array([-math.sin(a), math.cos(a), 0])
            beam(b, c - T * .42, c + T * .42, .54, .56, rng.choice(['#6a6a5e', '#5b5f52', '#747064', '#55603f']), CLAY, up=(math.cos(a), math.sin(a), 0), rough=.045, edge=.8, rings=4)
    for x in (-1.95, 1.95):
        beam(b, (x, 0, 0), (x, 0, 5.4), .38, .38, OAK, rough=.04, rings=7)
    pipe(b, [(-2.6, 0, 5.2), (2.9, 0, 5.2)], [.24, .24], OAK, seg=9, rings=8); t = np.linspace(0, 1, 50); rope(b, np.stack([-.5 + t * 1.0, np.cos(t * TAU * 6) * .3, 5.2 + np.sin(t * TAU * 6) * .3], -1), .09, rings=70)
    rope(b, [(.5, -.28, 5.2), (.5, -.3, 3.9)], .06); pipe(b, [(2.9, 0, 5.2), (2.95, 0, 4.4), (3.35, 0, 4.4)], [.09, .09], IRON, METAL, seg=6, rings=8)
    staves(b, [(.02, 2.95), (.40, 2.95), (.50, 3.75), (.44, 3.75), (.36, 3.05), (.02, 3.05)], 8, at=(.5, -.3, 0))
def fence(b):
    for i in range(7):
        x = -3.6 + i * 1.2; pipe(b, [(x, 0, -.3), (x + rng.normal(0, .05), 0, 1.4), (x + rng.normal(0, .08), 0, 2.5 + rng.uniform(-.2, .3))], [.12, .11, .07], '#54422e', seg=6, rings=5)
    for k in range(9):
        X = np.linspace(-3.9, 3.9, 27); pipe(b, np.stack([X, np.cos((X + 3.6) / 1.2 * math.pi) * .17 * (1 if k % 2 else -1), .3 + k * .21 + rng.normal(0, .02, 27)], -1), [.075, .06], rng.choice(['#5d4930', '#6b563a', '#4c3a27']), seg=5, rings=26)
def sheaf(b):
    for _ in range(80):
        a, r = rng.uniform(0, TAU), math.sqrt(rng.uniform(0, 1)); f = np.array([math.cos(a) * r, math.sin(a) * r, 0]); q = f * .24 + (0, 0, 1.5); e = f * .85 + (0, 0, 3.1 + rng.uniform(-.2, .3))
        cone(b, q, f * .52 + (0, 0, 0), .035, '#b08c3e', seg=3, rings=2); cone(b, q - (0, 0, .1), e, .03, '#b89444', seg=3, rings=2, bend=f * .1); cone(b, e - f * .06 - (0, 0, .15), e + f * .16 + (0, 0, .42), .085, '#cda24a', seg=5)
    rope(b, ring(.33, 1.5, 14), .08, '#9a7a3a', rings=20)
def sickle(b):
    pipe(b, [(0, 0, 0), (0, 0, 1.0)], [.12, .11], '#7a5230', seg=8, rings=5); a = np.linspace(-1.5, 2.1, 16)
    P = [[(.75 + math.cos(math.pi - t) * (r), y, 1.75 + math.sin(t) * r) for r, y in ((.80 - .16 * k, 0), (.72 - .2 * k, .05), (.62 + .1 * k, 0), (.72 - .2 * k, -.05))] for t, k in zip(a, np.linspace(0, .8, 16))]
    b.grid(np.array(P), rgb('#8a8a8c'), 'o', wrap=True, kind=METAL, rim=np.array([0, 0, 1, 0])[None]); pipe(b, [(0, 0, .9), (.12, 0, 1.15)], [.07, .06], IRON, METAL, seg=6, rings=3)
def scroll(b):
    X = np.linspace(-1.05, 1.05, 9)[None]; t = np.linspace(0, 1, 13)[:, None]; sheet(b, np.broadcast_to(X, (13, 9)), .12 * np.sin(t * 5) + 0 * X, 2.6 - 2.5 * t + 0 * X, '#c9b080', LEATHER, .02)
    for z in (2.65, .08):
        pipe(b, [(-1.25, 0, z), (1.25, 0, z)], [.17, .17], '#b89c68', LEATHER, seg=9, rings=6)
    lathe(b, [(0, 0), (.30, 0), (.34, .06), (.26, .12), (0, .10)], '#8a2018', WET, at=(.4, -.12, .55), seg=12, wob=.06, axis=np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]))

SETS = {
 'house': (2048, [bed, pillow, stool, table, cauldron, bowl, jug, candle, broom, bucket, chest]),
 'kit': (2048, [tray, brazier, cross, bleeding_bowl, knife, vinegar, key, flask, herbs, bag, purse, basket_big]),
 'market': (2048, [stall, cart, barrel, bread, apples, baskets, cheese, mug, cloth, sack, crate, bale]),
 'burial': (1024, [coveredcart, spade, lantern, bell, graveCross, ropecoil, shroud]),
 'yard': (1024, [well, fence, sheaf, sickle, scroll]),
}

def build(name):
    """One Builder holding every object of a set, standing well apart so they do not shade each other."""
    shapes.reseed(); globals()['rng'] = shapes.rng
    b = Builder(); spans, x = [], 0.0
    for fn in SETS[name][1]:
        i0, n0 = len(b.v), b.n
        fn(b)
        V = np.concatenate(b.v[i0:]); w = V[:, 0].min(), V[:, 0].max()
        off = np.array([x - w[0], 0, 0]); x += w[1] - w[0] + 4
        for i in range(i0, len(b.v)):
            b.v[i] = b.v[i] + off
        spans.append((fn.__name__, n0, b.n, off))
    return b, spans

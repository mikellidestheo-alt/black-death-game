"""Rat, chicken, toads and dog from pictures 18 to 21. The rat walks on four legs and wears nothing (Theo's choice)."""
import importlib
import shapes
importlib.reload(shapes)
from shapes import *

def bones(**k):
    return {n: (np.asarray(h, float), np.asarray(t, float), p) for n, (h, t, p) in k.items()}

def pair(d, name, h, t, parent):
    for s, S in ((1, '.L'), (-1, '.R')):
        d[name + S] = (np.array([h[0] * s, h[1], h[2]], float), np.array([t[0] * s, t[1], t[2]], float), parent)

def rat():
    b = Builder(); fur, pink = '#3d3634', '#b98a80'
    P = tube([(0, 2.35, .80), (0, 1.75, 1.02), (0, .85, 1.18), (0, -.1, 1.08), (0, -.95, .95), (0, -1.45, .98)], [.42, .92, 1.02, .88, .70, .50], seg=16, rings=18, flat=[1, .98, .95, .95, 1, 1], up=(0, 0, 1))
    y = P[..., 1]
    from folk import Full
    w = smooth(-.2, -1.1, y)
    b.grid(P, rgb(fur), {'body': Full(1 - w), 'neck': Full(w)}, wrap=True, kind=HAIR_K, cav=smooth(.45, .1, P[..., 2]) * .5)
    tufts(b, P, fur, lambda p: 'neck' if p[1] < -.8 else 'body', 90, .34, (0, .9, -.1), r=.07, zmin=.4)
    H = tube([(0, -1.15, 1.02), (0, -1.65, 1.10), (0, -2.15, .98), (0, -2.62, .80), (0, -2.92, .70)], [.46, .56, .46, .27, .15], seg=16, rings=14, flat=[1, .95, .92, .9, .9], up=(0, 0, 1))
    pale = smooth(-2.3, -2.8, H[..., 1])[..., None] * .8
    b.grid(H, rgb(fur) * (1 - pale) + rgb('#9c7a6c') * pale, 'head', wrap=True, kind=HAIR_K)
    tufts(b, H[:9], fur, 'head', 34, .26, (0, .8, .1), r=.055)
    pipe(b, [(0, -2.90, .74), (0, -3.02, .75)], [.12, .09], '#c58377', WET, 'head', seg=8, rings=4)
    pipe(b, [(0, -2.0, .66), (0, -2.45, .58), (0, -2.74, .56)], [.26, .19, .08], '#8a6a5e', SKIN_K, 'jaw', seg=8, rings=6, flat=[.6, .6, .6])
    for s in (1, -1):
        cone(b, (.05 * s, -2.80, .58), (.05 * s, -2.86, .36), .045, '#d9c89a', 'head', WET, seg=5)
        for k in range(5):
            cone(b, (.12 * s, -2.72, .74 - .03 * k), (.95 * s, -2.75 + .16 * k, .90 - .20 * k), .012, '#a89a90', 'head', seg=3)
        # large, thin, ragged ears
        c = np.array([.42 * s, -1.42, 1.42]); a = np.arange(14) / 14 * TAU
        rows = []
        for r, o in ((.02, .10), (.24, .13), (.42, .06), (.48, 0), (.46, -.06), (.20, -.06), (.02, -.06)):
            jag = 1 + .06 * np.sin(a * 5 + s)
            rows.append(c + np.stack([s * (.30 + np.cos(a) * r * jag * .85), -.25 * np.cos(a) * r - o, .28 + np.sin(a) * r * jag], -1))
        Q = np.stack(rows); Q = Q if s > 0 else Q[:, ::-1]
        b.grid(Q, np.stack([rgb('#8d5a50')] * 2 + [rgb('#a87468')] * 2 + [rgb(fur)] * 3)[:, None], 'ear.L' if s > 0 else 'ear.R', wrap=True, kind=SKIN_K, cav=np.array([.7, .3, 0, 0, 0, .1, .1])[:, None])
        eyeball(b, (.36 * s, -1.98, 1.26), .165, 38 * s, 'head', 'lid.L' if s > 0 else 'lid.R', '#4b413e', white='#2a1d18', edge=18, pitch=0)
    for m in (False, True):
        S = '.R' if m else '.L'
        pipe(b, [(.52, -.72, .95), (.62, -.90, .52), (.56, -1.02, .16)], [.34, .20, .13], fur, HAIR_K, 'fore' + S, seg=9, rings=8, mirror=m)
        pipe(b, [(.62, 1.45, 1.0), (.90, 1.10, .72), (.86, 1.42, .32)], [.60, .50, .20], fur, HAIR_K, 'hind' + S, seg=11, rings=9, mirror=m)
        for bone, at, n, L in (('fore' + S, (.56, -1.08, .10), 4, .34), ('hind' + S, (.86, 1.30, .10), 4, .46)):
            at = np.array(at, float)
            pipe(b, [at + (0, .22, .06), at + (0, -.10 - L * .4, 0)], [.13, .15], pink, SKIN_K, bone, seg=8, rings=5, flat=[.6, .5], mirror=m)
            for k in range(n):
                x = (k - 1.5) * .085
                e = at + (x * 1.6, -.12 - L * .95, -.02)
                pipe(b, [at + (x, -.12 - L * .3, .01), (at + e) / 2 + (x * .3, -.1, .05), e], [.05, .045, .035], pink, SKIN_K, bone, seg=5, rings=4, mirror=m)
                cone(b, e + (0, .02, .01), e + (x * .1, -.14, -.05), .028, '#4a423c', bone, METAL, mirror=m)
    t = np.linspace(0, 1, 30)
    path = np.stack([.9 * np.sin(t * 3.1) * t, 2.25 + 3.4 * t - .5 * t ** 2, .72 * (1 - t) ** 2.2 + .10], -1)
    R = np.interp(t, [0, .1, 1], [.26, .21, .035]) * (1 + .05 * np.cos(np.arange(30) * math.pi))
    P = tube(None, R, seg=8, path=path); tt = np.r_[0, 0, t, 1, 1]
    w = [smooth(.36, .28, tt), smooth(.28, .36, tt) * smooth(.70, .60, tt), smooth(.60, .70, tt)]
    b.grid(P, rgb(pink) * .9, {'tail1': w[0], 'tail2': w[1], 'tail3': w[2]}, wrap=True, kind=SKIN_K, cav=(np.r_[0, 0, np.arange(30) % 2, 0, 0] * .35)[:, None])
    d = bones(root=((0, 0, 0), (0, 0, .5), None), body=((0, 1.0, 1.0), (0, 0, 1.0), 'root'), neck=((0, -.6, 1.0), (0, -1.15, 1.02), 'body'), head=((0, -1.15, 1.02), (0, -2.0, 1.0), 'neck'), jaw=((0, -2.0, .75), (0, -2.6, .6), 'head'),
              tail1=((0, 2.25, .75), (.3, 3.2, .35), 'body'), tail2=((.4, 3.35, .33), (.85, 4.3, .15), 'tail1'), tail3=((.85, 4.3, .15), (.3, 5.1, .1), 'tail2'))
    pair(d, 'ear', (.45, -1.42, 1.5), (.7, -1.4, 1.9), 'head'); pair(d, 'lid', (.36, -1.98, 1.26), (.46, -2.2, 1.26), 'head')
    pair(d, 'fore', (.52, -.72, .95), (.56, -1.02, .16), 'body'); pair(d, 'hind', (.62, 1.45, 1.0), (.86, 1.42, .3), 'body')
    return b, d

def chicken():
    b = Builder(); fe, dk, pk = '#a8692a', '#6a3a18', '#cf8a84'
    P = tube([(0, 1.35, 2.15), (0, .85, 2.0), (0, .1, 1.80), (0, -.75, 2.0), (0, -1.15, 2.55)], [.62, 1.0, 1.18, .98, .52], seg=16, rings=16, up=(0, 0, 1))
    b.grid(P, rgb(fe), 'body', wrap=True, kind=HAIR_K, cav=smooth(1.3, .8, P[..., 2]) * .5)
    tufts(b, P, fe, 'body', 150, .42, (0, .75, -.45), r=.115, seg=4)
    N = tube([(0, -.95, 2.35), (0, -1.12, 3.0), (0, -1.10, 3.65), (0, -1.15, 4.05)], [.66, .42, .34, .40], seg=12, rings=12)
    w = smooth(.35, .9, np.linspace(0, 1, len(N)))
    b.grid(N, rgb('#b3772f'), {'body': 1 - w, 'neck': w}, wrap=True, kind=HAIR_K)
    tufts(b, N, '#b3772f', lambda p: 'neck' if p[2] > 2.9 else 'body', 60, .34, (0, .35, -.8), r=.075)
    c = np.array([0, -1.22, 4.40])
    H = tube([c + (0, .52, -.08), c + (0, .25, .05), c + (0, -.15, .02), c + (0, -.50, -.08)], [.25, .52, .52, .30], seg=14, rings=12)
    b.grid(H, rgb('#b3772f') * (1 - .55 * smooth(-1.25, -1.6, H[..., 1:2])) + rgb(pk) * .5 * smooth(-1.25, -1.6, H[..., 1:2]), 'head', wrap=True, kind=HAIR_K)
    tufts(b, H[:9], '#b3772f', 'head', 26, .24, (0, .8, .15), r=.05)
    for up in (True, False):
        pipe(b, [c + (0, -.42, -.05 if up else -.17), c + (0, -.82, -.12 if up else -.22), c + (0, -1.08, -.36 if up else -.33)], [.23, .15, .02] if up else [.17, .11, .03], '#c9962f', WET, 'head' if up else 'jaw', seg=10, rings=8, flat=[.9, .8, .8] if up else [.5, .5, .5], up=(0, 0, 1))
    for s in (1, -1):
        eyeball(b, c + (.33 * s, -.32, .10), .25, 26 * s, 'head', 'lid.L' if s > 0 else 'lid.R', pk, white='#f2ede0', edge=38)
        pipe(b, [c + (.10 * s, -.60, .17), c + (.33 * s, -.62, .34), c + (.60 * s, -.36, .47)], [.06, .10, .05], pk, SKIN_K, 'head', seg=7, rings=7)
        for k in range(3):
            cone(b, c + (.05 * (k - 1), .1 - .1 * k, .46), c + (.10 * (k - 1), .18, .86 - .1 * abs(k - 1)), .07, dk, 'head')
        # bare pink rump
        R = tube([(.40 * s, 1.0, 1.75), (.42 * s, 1.42, 1.72), (.36 * s, 1.72, 1.80)], [.45, .60, .36], seg=12, rings=9, up=(0, 0, 1))
        bump = 1 + .035 * np.maximum(0, np.sin(np.arange(12) * 2.6)[None] * np.sin(np.arange(len(R)) * 2.1)[:, None])
        b.grid(R * np.stack([bump, bump, np.ones_like(bump)], -1), rgb(pk), 'body', wrap=True, kind=SKIN_K, rim=.12)
    pipe(b, [(0, 1.45, 2.15), (0, 1.62, 2.40), (0, 1.60, 2.62)], [.36, .30, .12], pk, SKIN_K, 'body', seg=9, rings=6)
    for k in range(5):
        x = (k - 2) * .13
        pipe(b, [(x * .4, 1.60, 2.5), (x, 1.85, 2.95), (x * 1.9, 1.95 + .1 * (k % 2), 3.45 - abs(k - 2) * .14)], [.05, .13, .02], dk, HAIR_K, 'body', seg=6, rings=6, flat=[.3] * 3, up=(0, 1, 0))
    for m in (False, True):
        S = '.R' if m else '.L'
        W = tube([(1.0, -.55, 2.25), (1.22, .10, 2.0), (1.24, .85, 1.72), (1.10, 1.45, 1.62)], [.36, .56, .46, .12], seg=10, rings=10, flat=[.5, .42, .36, .3], up=(1, 0, 0))
        b.grid(W, rgb('#8f5522'), 'wing' + S, wrap=True, kind=HAIR_K, mirror=m)
        for k in range(12):
            y0 = -.3 + (k % 6) * .24; z0 = 2.25 - .32 * (k // 6) - (k % 6) * .07
            q = np.array([1.38, y0, z0])
            pipe(b, [q, q + (.05, .35, -.10), q + (-.02, .72, -.18)], [.05, .14, .03], '#7d4a1e', HAIR_K, 'wing' + S, seg=5, rings=5, flat=[.3] * 3, up=(1, 0, 0), mirror=m)
        leg = 'leg' + S
        P = tube([(.62, .15, 1.45), (.66, .20, 1.0), (.66, .28, .75)], [.52, .36, .17], seg=10, rings=7)
        b.grid(P, rgb(fe), leg, wrap=True, kind=HAIR_K, mirror=m); tufts(b, P[:6], fe, leg, 16, .26, (0, .2, -.8), r=.07, mirror=m)
        pipe(b, [(.66, .28, .85), (.68, .22, .5), (.70, .10, .16)], [.14, .12, .15], '#b08a4a', SKIN_K, leg, seg=8, rings=8, shape=lambda t, a: 1 + .06 * np.sin(t * 40) * np.ones_like(a), mirror=m)
        for dx, dy in ((-.42, -.62), (0, -.82), (.45, -.60), (.05, .55)):
            e = np.array([.70 + dx, .10 + dy, .10])
            pipe(b, [(.70, .10, .15), (np.array([.70, .10, .14]) + e) / 2 + (0, 0, .06), e], [.13, .12, .08], '#b08a4a', SKIN_K, leg, seg=7, rings=6, mirror=m)
            cone(b, e, e + np.array([dx, dy, 0]) * .34 + (0, 0, -.07), .06, '#4a4038', leg, METAL, bend=(0, 0, .05), seg=5, mirror=m)
    d = bones(root=((0, 0, 0), (0, 0, .5), None), body=((0, .2, 1.6), (0, -.4, 2.2), 'root'), neck=((0, -1.05, 2.8), (0, -1.12, 3.6), 'body'), head=((0, -1.12, 3.95), (0, -1.2, 4.6), 'neck'), jaw=((0, -1.6, 4.2), (0, -2.1, 4.1), 'head'))
    pair(d, 'lid', (.33, -1.54, 4.5), (.4, -1.8, 4.5), 'head'); pair(d, 'wing', (1.0, -.5, 2.3), (1.2, .5, 1.9), 'body'); pair(d, 'leg', (.62, .15, 1.45), (.7, .1, .15), 'root')
    return b, d

def toad(dry=False):
    b = Builder(); sk = '#5c5a26' if not dry else '#8a6536'; bl = '#77703c' if not dry else '#9a7544'
    k = .74 if dry else 1.0
    P = tube([(0, 1.75, .75), (0, 1.1, 1.05), (0, .2, 1.35), (0, -.65, 1.70), (0, -1.15, 1.80), (0, -1.62, 1.62)], [.40, 1.02, 1.36, 1.28, 1.08, .58], seg=20, rings=20, up=(0, 0, 1), flat=[.8, .85, .92, .88, .78, .72])
    P[..., 0] *= k * 1.06; P[..., 2] = np.maximum(P[..., 2], .12)
    under = smooth(1.2, .5, P[..., 2])[..., None]
    ridge = .05 * np.sin(np.arange(len(P)) * (2.1 if dry else 0))[:, None]
    P[..., 0] *= 1 + ridge
    b.grid(P, rgb(sk) * (1 - under) + rgb(bl) * under, 'body', wrap=True, kind=SKIN_K, cav=smooth(.35, .1, P[..., 2]) * .6 + (np.abs(ridge) * 6 if dry else 0), uvscale=1.2)
    for i in range(70):
        r0, c0 = rng.integers(2, len(P) - 3), rng.integers(0, 20)
        p = P[r0, c0]
        if p[2] < 1.0:
            continue
        n = p - (0, p[1], 1.0); n = n / np.linalg.norm(n); r = rng.uniform(.05, .13)
        pipe(b, [p - n * .04, p + n * r * .55], [r, r * .7], '#77702f' if not dry else '#9a7040', SKIN_K, 'body', seg=6, rings=3, rim=.4)
    a = np.linspace(-1.15, 1.15, 17)                                        # long glum mouth
    L = np.stack([np.sin(a) * .98 * k, -1.02 - np.cos(a) * .82, 1.50 - .30 * np.abs(a) ** 1.8 + (.10 if dry else 0)], -1)
    for dz, r, c in ((.05, .075, sk), (-.06, .085, bl)):
        pipe(b, L + (0, -.02, dz), [r * .5, r, r, r * .5], c, SKIN_K, 'body' if dz > 0 else 'jaw', seg=6, rings=17, rim=.25)
    pipe(b, L * (1, .985, 1), [.03, .03], '#3a2416', LEATHER, 'body', seg=5, rings=17, cav=.8)
    T = tube([(0, -.75, 1.0), (0, -1.35, 1.12), (0, -1.62, 1.28)], [.72, .70, .40], seg=14, rings=8, flat=[.7, .7, .7]); T[..., 0] *= k * 1.15
    b.grid(T, rgb(bl), 'jaw', wrap=True, kind=SKIN_K)
    for s in (1, -1):
        c = np.array([.60 * s * k, -1.12, 2.28])
        B = tube([c + (0, .34, -.16), c + (0, .05, .0), c + (0, -.14, -.02)], [.26, .42, .30], seg=10, rings=7); b.grid(B, rgb(sk), 'body', wrap=True, kind=SKIN_K)
        eyeball(b, c + (.04 * s, -.18, .02), .29, 24 * s, 'body', 'lid.L' if s > 0 else 'lid.R', sk, white='#c9a55c' if not dry else '#8a6a40', edge=6 if not dry else -14)
        pipe(b, [(.13 * s, -1.82, 1.86), (.14 * s, -1.86, 1.88)], [.05, .03], '#2e2412', LEATHER, 'body', seg=6, rings=3, cav=.9)
    for m in (False, True):
        S = '.R' if m else '.L'
        pipe(b, [(.92 * k, -.55, 1.15), (1.32 * k, -.85, .72), (1.05 * k, -1.35, .20)], [.42 * k, .34 * k, .24 * k], sk, SKIN_K, 'fore' + S, seg=10, rings=9, mirror=m)
        pipe(b, [(.85 * k, 1.25, .80), (1.55 * k, .55, .85), (1.60 * k, 1.25, .30)], [.55 * k, .62 * k, .30 * k], sk, SKIN_K, 'hind' + S, seg=11, rings=10, mirror=m)
        for bone, at, fw in (('fore' + S, np.array([1.05 * k, -1.35, .12]), (-.15, -1.0)), ('hind' + S, np.array([1.62 * k, 1.05, .12]), (.45, -.9))):
            for j in range(4):
                an = (j - 1.5) * .42; dx, dy = fw[0] * math.cos(an) - fw[1] * math.sin(an), fw[0] * math.sin(an) + fw[1] * math.cos(an)
                e = at + np.array([dx, dy, -.03]) * .62
                pipe(b, [at + (0, 0, .04), (at + e) / 2 + (0, 0, .06), e], [.13 * k, .08, .10], sk, SKIN_K, bone, seg=7, rings=6, mirror=m)
    if dry:
        rope(b, [(0, .3, 2.9), (0, .28, 3.9), (.05, .3, 5.2)], .07, bone='body', rings=22)
        a = np.linspace(0, TAU, 26); rope(b, np.stack([np.cos(a) * 1.10, .1 + np.sin(a) * .12, 1.45 + np.sin(a) * 1.35], -1), .06, bone='body', rings=40)
    d = bones(root=((0, 0, 0), (0, 0, .5), None), body=((0, .6, 1.0), (0, -.6, 1.4), 'root'), jaw=((0, -.7, 1.2), (0, -1.6, 1.2), 'body'))
    pair(d, 'lid', (.62 * k, -1.30, 2.3), (.7 * k, -1.6, 2.3), 'body'); pair(d, 'fore', (.92 * k, -.55, 1.15), (1.05 * k, -1.35, .2), 'root'); pair(d, 'hind', (.85 * k, 1.25, .8), (1.6 * k, 1.2, .3), 'root')
    return b, d

def dog():
    b = Builder(); g, lt = '#5b5754', '#9a8d7c'
    P = tube([(0, 1.35, .75), (0, 1.05, 1.35), (0, .35, 2.15), (0, -.35, 2.95), (0, -.55, 3.45)], [.70, 1.05, 1.02, .82, .60], seg=14, rings=16, up=(0, -1, 0))
    b.grid(P, rgb(g), 'body', wrap=True, kind=HAIR_K)
    tufts(b, P, g, 'body', 120, .52, (0, .25, -.8), r=.10)
    c = np.array([0, -.95, 4.15])
    H = tube([c + (0, .75, -.05), c + (0, .30, .10), c + (0, -.25, .05), c + (0, -.75, -.18), c + (0, -1.20, -.25)], [.42, .74, .72, .50, .36], seg=14, rings=14, up=(0, 0, 1), flat=[1, .95, .95, .85, .85])
    b.grid(H, rgb(g), 'head', wrap=True, kind=HAIR_K); tufts(b, H[:9], g, 'head', 50, .34, (0, .5, -.1), r=.08)
    M = tube([c + (0, -.55, -.50), c + (0, -1.05, -.55)], [.36, .24], seg=9, rings=6, flat=[.6, .6]); b.grid(M, rgb(lt), 'jaw', wrap=True, kind=HAIR_K)
    tufts(b, M, lt, 'jaw', 24, .42, (0, -.1, -1), r=.07); tufts(b, H[10:], lt, 'head', 34, .46, (0, .25, -.9), r=.07)
    pipe(b, [c + (0, -1.22, -.08), c + (0, -1.46, -.10)], [.21, .17], '#231d1b', WET, 'head', seg=10, rings=5, flat=[.8, .8])
    for s in (1, -1):
        eyeball(b, c + (.33 * s, -.60, .28), .20, 18 * s, 'head', 'lid.L' if s > 0 else 'lid.R', '#4d4947', edge=48)
        cone(b, c + (.20 * s, -.70, .52), c + (.62 * s, -.66, .66), .12, '#837a72', 'head', bend=(0, -.05, .08))
        E = tube([c + (.45 * s, .15, .55), c + (.82 * s, .02, .78), c + (1.08 * s, -.12, .40), c + (1.10 * s, -.18, .02)], [.22, .34, .32, .08], seg=9, rings=9, flat=[.4, .3, .28, .3], up=(0, 1, 0)); b.grid(E if s > 0 else E[:, ::-1], rgb('#474341'), 'ear.L' if s > 0 else 'ear.R', wrap=True, kind=HAIR_K)
    a = np.arange(22) / 22 * TAU
    ring = np.stack([np.cos(a) * .70, -.58 + np.sin(a) * .66, 3.42 - .18 * np.sin(a) * -1], -1)
    b.grid(tube(None, [.12] * 23, seg=6, path=np.vstack([ring, ring[:1]]), caps=(False, False), flat=[.5, .5]), rgb('#7a4a28'), 'body', wrap=True, kind=LEATHER, rim=.3)
    for m in (False, True):
        S = '.R' if m else '.L'
        L = pipe(b, [(.52, -.55, 2.5), (.60, -.72, 1.4), (.60, -.78, .28)], [.46, .30, .26], g, HAIR_K, 'fore' + S, seg=10, rings=10, mirror=m); tufts(b, L[:9], g, 'fore' + S, 22, .3, (0, .3, -.9), r=.07, mirror=m)
        L = pipe(b, [(.72, .95, 1.1), (1.12, .10, 1.30), (1.02, .30, .40)], [.72, .62, .28], g, HAIR_K, 'hind' + S, seg=11, rings=10, mirror=m); tufts(b, L[:9], g, 'hind' + S, 24, .34, (0, .4, -.8), r=.08, mirror=m)
        for bone, at in (('fore' + S, np.array([.60, -.92, .18])), ('hind' + S, np.array([1.05, -.10, .18]))):
            pipe(b, [at + (0, .3, .06), at + (0, -.2, .06), at + (0, -.42, .0)], [.24, .32, .24], lt, HAIR_K, bone, seg=9, rings=6, flat=[.8, .75, .6], mirror=m)
            for j in range(3):
                q = at + ((j - 1) * .17, -.55, -.04); cone(b, q, q + (0, -.18, -.08), .05, '#2a2522', bone, METAL, mirror=m)
    T = pipe(b, [(0, 1.8, .5), (.35, 2.5, .28), (.95, 2.9, .42), (1.35, 2.75, .85)], [.24, .26, .22, .05], g, HAIR_K, 'tail', seg=8, rings=12); tufts(b, T, g, 'tail', 34, .4, (.3, .5, .1), r=.08)
    d = bones(root=((0, 0, 0), (0, 0, .5), None), body=((0, .9, .9), (0, -.2, 2.8), 'root'), head=((0, -.6, 3.6), (0, -1.0, 4.5), 'body'), jaw=((0, -1.3, 3.75), (0, -1.9, 3.6), 'head'), tail=((0, 1.7, .5), (.4, 2.5, .3), 'root'))
    pair(d, 'lid', (.33, -1.55, 4.43), (.4, -1.8, 4.43), 'head'); pair(d, 'ear', (.45, -.8, 4.7), (.9, -.9, 4.9), 'head'); pair(d, 'fore', (.52, -.55, 2.5), (.6, -.78, .3), 'root'); pair(d, 'hind', (.72, .95, 1.1), (1.0, .3, .4), 'root')
    return b, d

BEASTS = {'rat': rat, 'chicken': chicken, 'toad': toad, 'toad-dried': lambda: toad(True), 'dog': dog}

"""Builds every person from one body, one skeleton and one set of faces. FOLK (in folk_cast.py) holds a short recipe for each.

Same scale as the flea: 100 picture pixels = 1 unit, feet on z = 0, face towards -Y, their left on +X.
Kinds of surface: 0 cloth, 1 eye, 2 wet, 3 leather, 4 skin, 5 hair or fur, 6 metal, 7 wood.
"""
import math
import numpy as np
import flea as F
from flea import TAU, Builder, catmull, gauss, rgb, smooth, tube

HI = 1
LO = 1.0                                      # below 1 for background villagers
def n_(k):
    return max(5, int(round(k * LO))) * HI
CLOTH, EYE_K, WET, LEATHER, SKIN_K, HAIR_K, METAL, WOOD = range(8)
WHITE = rgb('#ece3d2')
LIP = rgb('#a8604c')

BASE = dict(
    skin='#d09a72', size=1.0,
    sh=4.70, sw=1.10, chest=(1.02, .74), waist=(.94, .72), hip=(1.05, .82), hem=(1.24, .98), waist_z=3.25, hem_z=.95, belly=0.0, hunch=0.0,
    garment='#7a5a3c', rag=.05, folds=1.0, sleeve=None, sleeve_r=.34, cuff=None, bare_arm=0.0, fur=None, leg='#5b4c3a', leg_r=1.0,
    boot='#4d3524', boot_top=1.05, foot='boot', belt='#6b4526', pouch=None, apron=None, apron_col='#cdbfa4', rope=False,
    hw=.52, hd=.56, hh=.68, hz=5.55, hy=-.10, jaw=.85, chin=.5, nose=1.0, nose_w=1.0, nose_drop=0.0, cheek=.5, wrinkle=.2, bags=.4, eye=1.0, brow=1.0, brow_col=None, blush=.5, ear=1.0, stubble=0.0,
    hair=None, hair_style='short', beard=None, beard_len=.4, hood=None, hood_style='hood', cowl=None, cowl_len=.5, shawl=None, shawl_len=1.2, cross=False, rings=False, liripipe=False, hat=False, hand=1.0, gloves=None, hem_fur=False, patches=(),
)

NEUTRAL = dict(up=.010, down=.012, width=.36, curve=-.10, corner=0.0, jaw=0.0, lid_u=21.0, lid_l=-20.0, slant=0.0, brow_in=0.0, brow_out=0.0, brow_mid=0.0, cheek=0.0, eye=1.0)
def face(**k):
    return {**NEUTRAL, **k}
FACES = {
    'blink': face(lid_u=-9, lid_l=-10, brow_mid=-.01),
    'talk': face(up=.05, down=.15, width=.29, jaw=.5, curve=0),
    'smug': face(corner=.10, curve=.16, width=.40, lid_u=14, lid_l=-16, slant=5, brow_in=-.03, brow_out=.05, cheek=.5),
    'fear': face(up=.07, down=.15, width=.30, curve=-.32, jaw=.6, lid_u=62, lid_l=-46, eye=1.08, brow_in=.12, brow_out=.02, brow_mid=.10),
    'disgust': face(curve=-.42, width=.35, up=.03, lid_u=8, lid_l=-10, slant=9, brow_in=-.08, brow_out=.03, cheek=.9),
    'cough': face(up=.06, down=.14, width=.22, jaw=.55, lid_u=-6, lid_l=-8, slant=5, brow_in=-.05, brow_mid=-.02, cheek=.7),
    'sad': face(curve=-.36, lid_u=15, lid_l=-22, slant=-9, brow_in=.10, brow_out=-.05),
}


class Person:
    def __init__(self, spec, fc=None):
        self.s = {**BASE, **spec}
        self.fc = {**NEUTRAL, **spec.get('mood', {})} if fc is None else fc
        self.b = Builder()
        self.rng = np.random.default_rng(1348)
        s = self.s
        self.top_y = -.55 * s['hunch']                                  # a stoop carries the shoulders and head forward
        self.HC = np.array([0, s['hy'] - .95 * s['hunch'], s['hz'] - .62 * s['hunch']])
        self.sh = s['sh'] - .30 * s['hunch']
        self.skin = rgb(s['skin'])

    # ------------------------------------------------------------ the shape of the clothed body
    def lean(self, z):
        return self.top_y * smooth(2.7, self.sh, z)

    def radii(self, z):
        s, sh = self.s, self.sh
        zs = [s['hem_z'] - .4, s['hem_z'], 2.45, s['waist_z'], (s['waist_z'] + sh) / 2 + .1, sh - .42, sh - .12, sh + .08, sh + .26, sh + .40]
        c, w, h, m, sw = s['chest'], s['waist'], s['hip'], s['hem'], s['sw']
        rx = [m[0], m[0], h[0], w[0], c[0], sw * 1.0, sw * .93, sw * .66, .40, .33]
        ry = [m[1], m[1], h[1], w[1], c[1], c[1] * .93, c[1] * .74, .50, .38, .33]
        return np.interp(z, zs, rx), np.interp(z, zs, ry)

    def surf(self, a, z, off=0.0, fold=True):
        """A point on the clothes: a runs round the body from the front (0) to their left (pi/2)."""
        s = self.s
        a, z = np.broadcast_arrays(np.asarray(a, float), np.asarray(z, float))
        rx, ry = self.radii(z)
        c, sn = np.cos(a), np.sin(a)
        p = 2.35
        r = (np.abs(sn / rx) ** p + np.abs(c / ry) ** p) ** (-1 / p)
        low = smooth(s['waist_z'] - .05, s['hem_z'], z)
        if fold:
            f = (np.sin(a * 9 + .6 * np.sin(a * 2)) * .5 + np.sin(a * 14 + 1.7 + z * .5) * .3 + np.sin(a * 5 + 2.1) * .35)
            r = r * (1 + s['folds'] * f * (.018 + .135 * low))
            near = np.exp(-((z - s['waist_z']) / .22) ** 2)                 # gathers beside the belt
            r = r * (1 - .045 * near + s['folds'] * near * .022 * np.sin(a * 23))
            r = r + s['folds'] * .034 * np.sin(z * 9 + 3 * np.sin(a * 2 + z)) * smooth(s['waist_z'], s['waist_z'] + .4, z) * smooth(self.sh + .1, self.sh - .4, z)
        bel = s['belly'] * np.exp(-((z - s['waist_z'] + .02) / .62) ** 2) * np.clip(c, 0, 1) ** 1.5
        r = r + bel + off
        return np.stack([r * sn, -r * c + self.lean(z), z * np.ones_like(r)], -1)

    def bones_at(self, z, x):
        """Skin weights for anything lying on the body."""
        s = self.s
        chest = smooth(s['waist_z'] + .2, s['waist_z'] + 1.0, z)
        leg = smooth(2.35, 1.3, z) * .72
        side = smooth(-.45, .45, x)
        spine = smooth(2.7, s['waist_z'] + .2, z) * (1 - chest)
        return {'chest': chest, 'spine': spine, 'hips': np.clip(1 - chest - spine - leg, 0, 1), 'thigh.L': leg * side, 'thigh.R': leg * (1 - side)}

    def sheet(self, a, z, off, col, kind=CLOTH, rim=0.0, cav=0.0, wrap=False, bone=None):
        P = self.surf(a, z, off)
        self.b.grid(P, col, bone or self.w2(P), rim=rim, cav=cav, wrap=wrap, kind=kind)
        return P

    def w2(self, P):
        w = self.bones_at(P[..., 2], P[..., 0])
        return {k: Full(v) for k, v in w.items()}

    # ------------------------------------------------------------ parts
    def tunic(self):
        s, b = self.s, self.b
        m = n_(28)
        a = np.arange(m) / m * TAU
        n = n_(24)
        z = np.concatenate([np.linspace(self.sh + .40, self.sh - .5, n_(8)), np.linspace(self.sh - .5, s['hem_z'], n - n_(8) + 1)[1:]])
        Z = np.repeat(z[:, None], m, 1)
        jag = np.interp(np.arange(m) / m, np.linspace(0, 1, 31), np.r_[(j := self.rng.normal(0, s['rag'], 30)), j[0]])
        Z[-1] += jag
        Z[-2] += jag * .5
        A = np.repeat(a[None], len(z), 0)
        P = self.surf(A, Z)
        inner = self.surf(a, Z[-1] + .02, -.07)[None]
        up = self.surf(a, Z[-1] + .45, -.12)[None]
        P = np.concatenate([P, inner, up])
        low = smooth(s['waist_z'], s['hem_z'], np.r_[z, s['hem_z'], s['hem_z']])[:, None]
        f = np.sin(A * 9 + .6 * np.sin(A * 2)) * .5 + np.sin(A * 14 + 1.7 + Z * .5) * .3 + np.sin(A * 5 + 2.1) * .35
        f = np.concatenate([f, f[-1:], f[-1:]])
        cav = np.clip(-f * (.18 + .95 * low), 0, .8)
        cav[-2:] = (.6, )
        cav[-1:] = 1
        rim = np.clip(f, 0, 1) * low * .35
        rim[-3] = .7
        col = rgb(s['garment'])
        C = np.ones(P.shape) * col * (1 - .25 * smooth(1.6, .9, P[..., 2:3]))
        b.grid(P, C, self.w2(P), rim=rim, cav=cav, wrap=True)

    def arms(self):
        s, b = self.s, self.b
        sw, sh, ty = s['sw'], self.sh, self.top_y
        S0 = np.array([sw * .72, ty * .95 + .02, sh - .43]); E0 = np.array([sw + .34, ty * .8 + .10, sh - 1.20]); W0 = np.array([sw + .50, ty * .75 - .16, sh - 2.10])
        self.J = dict(shoulder=S0, elbow=E0, wrist=W0)
        r = s['sleeve_r']
        col = rgb(s['sleeve'] or s['garment'])
        bare = s['bare_arm']
        n = n_(14)
        t = np.linspace(0, 1, n)
        path = catmull([S0, (S0 + E0) / 2 + (.06, .02, 0), E0, (E0 + W0) / 2 + (.02, -.02, 0), W0], n)
        R = np.interp(t, [0, .12, .5, .8, 1], [r * 1.12, r * 1.10, r * .95, r * .82, r * .74])
        wr = lambda tt, a: 1 + .055 * np.sin(tt * 38 + 1.6 * np.sin(a + tt * 7)) * smooth(.1, .3, tt) * np.ones_like(a)
        stop = 1 - bare
        keep = max(4 * HI, int(round(n * stop)))
        T = lambda k: np.concatenate([[0, 0], t[:k], [t[k - 1]] * 2])
        for mir in (False, True):
            S = '.R' if mir else '.L'
            def wt(tt):
                e = smooth(.42, .58, tt); c = smooth(.14, .0, tt) * .55
                return {'chest': c, 'upper' + S: (1 - e) * (1 - c), 'lower' + S: e}
            if bare:
                P = tube(None, np.interp(t, [0, .5, .62, .9, 1], [.27, .23, .25, .17, .16]) * s['hand'], seg=10, path=path)
                b.grid(P, self.skin, wt(T(n)), wrap=True, mirror=mir, kind=SKIN_K, cav=0)
            if stop > 0:
                P = tube(None, R[:keep], seg=n_(10), path=path[:keep], shape=wr, caps=(True, bare == 0))
                tt = T(keep) if bare == 0 else T(keep)[:-2]
                cav = np.clip(-np.sin(tt * 38), 0, 1) * smooth(.1, .3, tt) * .55
                rim = np.clip(np.sin(tt * 38), 0, 1) * .25
                b.grid(P, col, wt(tt), wrap=True, mirror=mir, cav=cav[:, None], rim=rim[:, None])
            k = keep - 1
            if s['cuff'] or bare:                                             # turned-back or furred cuff
                d = path[k] - path[k - 1]; d /= np.linalg.norm(d)
                fur = s['cuff'] == 'fur'
                cr = R[k] * (1.55 if fur else 1.16)
                c0 = path[k] - d * (.34 if fur else .20)
                cc = rgb(s['fur']) if fur else col * 1.12
                P = tube([c0, path[k] - d * .08, path[k] + d * .06], [cr * .88, cr, cr * .9], seg=n_(10), rings=5 * HI, shape=(lambda tt, a: 1 + .07 * np.sin(a * 6 + tt * 9)) if fur else None)
                b.grid(P, cc, 'lower' + S if t[k] > .5 else 'upper' + S, wrap=True, mirror=mir, kind=HAIR_K if fur else CLOTH, rim=.2, cav=0)
                if fur:
                    self.tufts(P[2:-2], cc, 'lower' + S, 13, .16, d * .6, mir)
            self.hand(W0, mir)

    def hand(self, w, mir):
        s, b = self.s, self.b
        S = '.R' if mir else '.L'
        z = 1.22 * s['hand']
        d = np.array([.10, -.10, -1.0]); d /= np.linalg.norm(d)
        o = np.array([-.25, -1.0, .05]); o -= d * (o @ d); o /= np.linalg.norm(o)      # towards the thumb
        n = np.cross(d, o); n *= -np.sign(n[0])                                      # palm side, towards the body
        g = s['gloves']
        col = rgb(g) if g else self.skin
        kind = LEATHER if g else SKIN_K
        def bit(pts, rr, bone, seg=7, rings=4, flat=None, up=None, rim=0.0):
            seg, rings = (max(4, round(seg * LO)), max(3, round(rings * LO)))
            P = tube(pts, rr, seg=seg * (2 if HI > 1 else 1), rings=rings * HI, flat=flat, up=n if up is None else up)
            tt = np.linspace(0, 1, len(P))[:, None]
            b.grid(P, col, bone, wrap=True, mirror=mir, kind=kind, cav=np.maximum(smooth(.18, 0, tt), 0) * .55, rim=rim)
        bit([w - d * .12, w + d * .16 * z, w + d * .36 * z], [.155 * z, .215 * z, .205 * z], 'hand' + S, seg=9, rings=5, flat=[.85, .60, .52])
        for sp, ln in ((.150, .30), (.050, .35), (-.050, .33), (-.140, .26)):
            r = w + d * .33 * z + o * sp * z
            q = r + d * ln * .52 * z + o * sp * .22 * z + n * .035 * z
            e = r + d * ln * .98 * z + o * sp * .20 * z + n * .115 * z
            bit([r, (r + q) / 2 - n * .012, q, e], [.066 * z, .064 * z, .066 * z, .048 * z], 'grip' + S, seg=6, rings=5)
        r = w + d * .08 * z + o * .13 * z
        bit([r, r + d * .13 * z + o * .13 * z + n * .03, r + d * .27 * z + o * .15 * z + n * .07], [.078 * z, .074 * z, .052 * z], 'thumb' + S, seg=6, rings=4)
        if s['rings'] :
            for sp in (.150, -.050):
                c = w + d * .43 * z + o * sp * z
                b.grid(tube([c - d * .02, c + d * .02], [.080 * z, .080 * z], seg=8, rings=2), rgb('#d89a2e'), 'grip' + S, wrap=True, mirror=mir, kind=METAL)
        self.J['palm'] = w + d * .40 * z + n * .10

    def legs(self):
        s, b = self.s, self.b
        k = s['leg_r']
        H, K, A = np.array([.45, .04, 2.50]), np.array([.53, -.05, 1.42]), np.array([.60, .10, .42])
        self.J.update(hip=H, knee=K, ankle=A)
        n = n_(11)
        t = np.linspace(0, 1, n)
        path = catmull([H, (H + K) / 2 + (.01, -.05, 0), K, (K + A) / 2 + (0, .06, 0), A], n)
        bare = s['foot'] == 'bare'
        R = np.interp(t, [0, .3, .5, .7, 1], [.40, .37, .30, .30, .19] if bare else [.42, .38, .31, .31, .25]) * k
        wr = (lambda tt, a: 1 + .05 * np.sin(tt * 30 + 1.5 * np.sin(a))) if not bare else None
        col = self.skin if bare else rgb(s['leg'])
        for mir in (False, True):
            S = '.R' if mir else '.L'
            P = tube(None, R, seg=n_(9), path=path, shape=wr)
            tt = np.concatenate([[0, 0], t, [1, 1]])
            e = smooth(.42, .58, tt)
            b.grid(P, col, {'thigh' + S: 1 - e, 'shin' + S: e}, wrap=True, mirror=mir, kind=SKIN_K if bare else CLOTH, cav=(np.clip(-np.sin(tt * 30), 0, 1) * .5 * (not bare))[:, None])
            fo = np.array([.26, -.965, 0])                                       # feet turn out a little
            sd = np.array([.965, .26, 0])
            if bare:
                c = A * (1, 1, 0)
                P = tube([c + (0, .16, .16), c + (0, .02, .24), c + fo * .42 + (0, 0, .17), c + fo * .72 + (0, 0, .11)], [.15, .20, .20, .17], seg=9 * HI, rings=8 * HI, flat=[1, .95, .75, .5], up=(0, 0, 1))
                b.grid(P, self.skin, 'foot' + S, wrap=True, mirror=mir, kind=SKIN_K)
                for i, (sp, ln) in enumerate(((-.15, .22), (-.055, .20), (.03, .18), (.105, .15), (.17, .12))):
                    r0 = c + fo * (.70 - .05 * i) + sd * sp + (0, 0, .085)
                    P = tube([r0, r0 + fo * ln * .6 + (0, 0, .02), r0 + fo * ln - (0, 0, .01)], [.07 - .007 * i, .068 - .008 * i, .05 - .006 * i], seg=6, rings=4)
                    b.grid(P, self.skin, 'foot' + S, wrap=True, mirror=mir, kind=SKIN_K)
                continue
            bc = rgb(s['boot'])
            top = s['boot_top']
            q = np.linspace(0, 1, 8 * HI)
            sp = catmull([[A[0] * .98, .06, top], [A[0], .07, (top + .35) / 2], [A[0], .10, .26]], 8 * HI)
            slouch = lambda tt, a: 1 + .06 * np.sin(tt * 17 + 1.3 * np.sin(a + 1)) + .05 * np.exp(-(tt / .12) ** 2)
            P = tube(None, np.interp(q, [0, .5, 1], [.37, .31, .30]) * min(1.1, .55 + .45 * k), seg=n_(10), path=sp, shape=slouch)
            qq = np.concatenate([[0, 0], q, [1, 1]])
            low = smooth(.75, 1, qq)
            b.grid(P, bc, {'shin' + S: 1 - low, 'foot' + S: low}, wrap=True, mirror=mir, kind=LEATHER, cav=np.maximum(np.clip(-np.sin(qq * 17), 0, 1) * .6, (qq == 0) * 1.0)[:, None], rim=np.exp(-((qq - .06) / .06) ** 2)[:, None] * .8)
            c = A * (1, 1, 0)
            P = tube([c + (0, .24, .24), c + (0, .02, .27), c + fo * .42 + (0, 0, .24), c + fo * .80 + (0, 0, .20)], [.23, .27, .29, .245], seg=n_(11), rings=n_(8), flat=[.92, .98, .84, .72], up=(0, 0, 1))
            P[..., 2] = np.maximum(P[..., 2], .055)
            b.grid(P, bc, 'foot' + S, wrap=True, mirror=mir, kind=LEATHER, rim=np.linspace(0, .5, len(P))[:, None], cav=smooth(.16, .06, P[..., 2]) * .7)
            P = tube([c + (0, .27, .05), c + (0, .02, .05), c + fo * .42 + (0, 0, .05), c + fo * .84 + (0, 0, .05)], [.21, .245, .285, .235], seg=12, rings=6, flat=[.2] * 4, up=(0, 0, 1))
            b.grid(P, bc * .45, 'foot' + S, wrap=True, mirror=mir, kind=LEATHER)

    # ------------------------------------------------------------ the head
    def hr(self, d):
        s = self.s
        p = 2.25
        q = np.abs(d / np.array([s['hw'], s['hd'], s['hh']]))
        zz = d[..., 2]
        wide = 1 - (1 - s['jaw']) * smooth(-.15, -.85, zz) + .04 * smooth(.2, .7, zz)
        q[..., 0] /= wide
        q[..., 1] /= 1 - .10 * smooth(-.3, -.95, zz) * (1 - s['chin'])
        return (q ** p).sum(-1) ** (-1 / p)

    def front_y(self, x, z):
        s = self.s
        k = np.clip(1 - np.abs(x / s['hw']) ** 2.25 - np.abs(z / s['hh']) ** 2.25, 0, 1)
        return -s['hd'] * k ** (1 / 2.25)

    EYE_U, EYE_V = .44, .10

    def relief(self, x, z, front):
        s, fc = self.s, self.fc
        a, v = np.abs(x) / s['hw'], z / s['hh']
        N, W = s['nose'], s['nose_w']
        g = lambda u0, v0, su, sv: np.exp(-((a - u0) / su) ** 2 - ((v - v0) / sv) ** 2)
        d = np.zeros_like(x)
        tip = -.20 - .06 * s['nose_drop']
        ridge = np.clip((.26 - v) / (.26 - tip), 0, 1)                             # bridge to tip
        below = np.where(v < tip, np.exp(-((v - tip) / .055) ** 2), 1)
        d += .235 * N * ridge ** 1.25 * below * np.exp(-(a / (.105 * W + .055 * W * ridge)) ** 2) * (v < .30)
        d += .06 * N * g(0, .06, .10, .09)                                      # bump on the bridge
        d += .085 * N * g(.20 * W, tip - .005, .085 * W, .070)                     # nostril wings
        d -= .05 * g(.10 * W, tip - .070, .045, .025)
        d -= .125 * g(self.EYE_U, self.EYE_V, .25, .155)                          # eye sockets
        d += .055 * s['brow'] * g(.38, .30, .36, .075)                             # brow bone
        d -= .03 * g(0, .30, .07, .10)
        lift = .07 * fc['cheek']
        d += (.05 * s['cheek'] + .04 * fc['cheek']) * g(.60, -.16 + lift, .24, .20)
        d += .10 * max(0, s['cheek'] - .5) * g(.62, -.52, .30, .26)                 # jowls on the heavy ones
        d -= .05 * max(0, .5 - s['cheek']) * g(.62, -.38, .20, .24)                 # hollow cheeks on the thin ones
        d += .055 * g(0, -.50, .32, .15)                                         # mouth mound
        d += .085 * s['chin'] * g(0, -.86, .26, .13)
        d -= .03 * g(0, -.70, .30, .05)
        t = np.clip((a - .22) / .30, 0, 1)
        fold = -.22 - .30 * t
        k = .5 + s['wrinkle'] + .6 * fc['cheek']
        d -= .020 * k * np.exp(-((v - fold) / .035) ** 2) * smooth(.19, .27, a) * smooth(.58, .46, a)
        d += .014 * k * np.exp(-((v - fold - .06) / .05) ** 2) * smooth(.22, .30, a) * smooth(.62, .5, a)
        r = np.hypot((a - self.EYE_U) / 1.25, v - self.EYE_V)
        bl = smooth(-.03, -.10, v - self.EYE_V)
        d += s['bags'] * bl * (.030 * np.exp(-((r - .215) / .035) ** 2) - .022 * np.exp(-((r - .272) / .018) ** 2))
        for i, f in enumerate((.50, .60, .70)):                                   # forehead lines
            d -= .012 * s['wrinkle'] * np.exp(-((v - f - .02 * np.cos(a * 5 + i)) / .014) ** 2) * smooth(.6, .4, a)
        d -= .018 * s['wrinkle'] * (g(.07, .34, .018, .07))
        return d * front

    def head(self):
        s, b, fc, HC = self.s, self.b, self.fc, self.HC
        seg, out = n_(52), n_(33) + 1
        t = np.arange(seg) / seg * TAU
        t = t - .16 * np.sin(2 * t)
        m0 = np.array([0, -1.0, -.62]); m0 /= np.linalg.norm(m0)
        ex = np.array([1.0, 0, 0]); ez = np.cross(ex, m0); ez = ez if ez[2] > 0 else -ez
        mx, mz = F.mouth_line(t, {**fc, 'shift': 0.0, 'up': max(fc['up'], .06) if fc['jaw'] else fc['up']})
        x0 = np.cos(t); prof = np.clip(1 - x0 ** 2, 0, 1) ** .62
        mz = fc['curve'] * (x0 ** 2 - .35) * .55 + fc['corner'] * smooth(.25, 1, x0) + np.where(np.sin(t) >= 0, fc['up'], -fc['down']) * prof

        def on(qx, qz, lift):
            rho = np.maximum(np.hypot(qx, qz), 1e-6)
            d = np.cos(rho)[:, None] * m0 + (np.sin(rho) / rho)[:, None] * (qx[:, None] * ex + qz[:, None] * ez)
            p = d * self.hr(d)[:, None]
            front = smooth(.15, -.20, p[:, 1])
            return p + (d * .55 + np.array([0, -.45, 0])) * (self.relief(p[:, 0], p[:, 2], front) + lift)[:, None]

        e = np.linspace(0, 1, out) ** 1.5
        rings, rim, cav, col = [], [], [], []
        lips = on(mx, mz, 0.0)
        mid = lips.mean(0)
        dark = rgb('#4a1d18')
        for depth, sz in ((.34, .03), (.32, .55), (.18, .92), (.05, 1.0)):
            p = mid + (lips - mid) * sz
            p[:, 1] += depth
            rings.append(p); rim.append(np.zeros(seg)); cav.append(np.full(seg, .85 if depth > .1 else .5)); col.append(np.tile(dark, (seg, 1)))
        rings.append(on(mx, mz, .004)); rim.append(np.zeros(seg)); cav.append(np.full(seg, .85)); col.append(np.tile(LIP * .5, (seg, 1)))
        tc = np.stack([np.cos(t), np.sin(t)], 1)
        lipc = LIP * .55 + self.skin * .45
        for j, k in enumerate(e[1:], 1):
            i = j / HI
            reach = k * 3.06
            qx = mx * (1 - k) ** 1.5 + reach * tc[:, 0]
            qz = mz * (1 - k) ** 1.5 + reach * tc[:, 1]
            roll = np.interp(i, [0, 1, 2, 3, 4, 5, 6], [.006, .022, .032, .030, .012, -.004, 0])
            rings.append(on(qx, qz, roll))
            rim.append(np.zeros(seg)); cav.append(np.full(seg, np.interp(i, [0, .6, 1.5, 4.2, 5, 6], [.9, .5, 0, 0, .28, 0])))
            col.append(np.tile(self.skin + (lipc - self.skin) * np.interp(i, [0, 3.5, 4.6], [1, 1, 0]), (seg, 1)))
        P = np.stack(rings)
        lower = smooth(.2, -.6, np.sin(t))
        fall = np.concatenate([np.ones(5), (1 - e[1:]) ** 1.6])[:, None] * lower[None]
        P[..., 2] -= .10 * fc['jaw'] * fall
        P[..., 1] += .03 * fc['jaw'] * fall
        x, z = P[..., 0], P[..., 2]
        fr = smooth(.1, -.2, P[..., 1]); keep = np.zeros(P.shape[:2]); keep[5:] = 1
        a, v = np.abs(x) / s['hw'], z / s['hh']
        g = lambda u0, v0, su, sv: np.exp(-((a - u0) / su) ** 2 - ((v - v0) / sv) ** 2)
        tip = -.20 - .06 * s['nose_drop']
        C = np.stack(col)
        red = np.clip((s['blush'] * (.75 * g(0, tip, .17 * s['nose_w'], .10) + .75 * g(.62, -.18, .24, .19)) + .25 * g(self.EYE_U, .10, .3, .2)) * fr * keep, 0, .85)[..., None]
        C = C * (1 - red) + C * rgb('#f0806a') * 1.35 * red
        if s['stubble']:
            st = (smooth(-.22, -.42, v) * smooth(.1, -.1, P[..., 1]) * keep * s['stubble'] * .26 * (1 - g(0, -.5, .3, .06)))[..., None]
            C = C * (1 - st) + rgb('#4a3a30') * st
        r = np.hypot((a - self.EYE_U) / 1.25, v - self.EYE_V)
        bag = smooth(-.03, -.10, v - self.EYE_V) * np.exp(-((r - .272) / .02) ** 2) * .5 * s['bags']
        t2 = np.clip((a - .22) / .30, 0, 1)
        line = np.exp(-((v + .22 + .30 * t2) / .03) ** 2) * smooth(.19, .27, a) * smooth(.58, .46, a) * (.18 + .5 * s['wrinkle'])
        lines = sum(np.exp(-((v - f - .02 * np.cos(a * 5 + i)) / .012) ** 2) for i, f in enumerate((.50, .60, .70))) * smooth(.6, .4, a) * s['wrinkle'] * .5
        dk = (.9 * g(.095 * s['nose_w'], tip - .075, .05, .024) + .32 * g(self.EYE_U, .12, .30, .17) + bag + line + lines) * fr * keep
        b.grid(P + HC, np.clip(C, 0, 1), 'head', cav=np.clip(np.maximum(np.stack(cav), dk), 0, 1), rim=0, wrap=True, uvscale=1.9, kind=SKIN_K)
        # teeth and tongue, seen only when the mouth opens
        c = HC + mid
        dr = .10 * fc['jaw'] + fc['down'] * .5
        ti = np.linspace(-1, 1, 9)
        for up in (True, False):
            zz = (.035 if up else -.055 - dr)
            row = np.stack([ti * .15, .07 + .05 * ti ** 2, np.zeros(9)], 1) + c + (0, 0, zz)
            Pq = np.stack([row, row + (0, -.012, -.05 if up else .05), row + (0, .03, -.05 if up else .05)])
            b.grid(Pq, rgb('#d8c49a'), 'head', kind=WET)
        b.grid(tube([c + (0, .25, -.04 - dr * .6), c + (0, .08, -.04 - dr * .8)], [.11, .10], seg=8, rings=4, flat=[.35, .35]), rgb('#b0564a'), 'head', wrap=True, kind=WET)
        for sg in (1, -1):
            if not s['hat']:
                self.eye(sg)
            self.brow(sg)
            if s['ear'] and not (s['hood'] or s['hat']):
                self.ear(sg)

    def eye(self, sg):
        s, b, fc = self.s, self.b, self.fc
        x, z = self.EYE_U * s['hw'], self.EYE_V * s['hh']
        R0 = .142 * s['eye'] * (s['hw'] / .52)
        c0 = np.array([x, self.front_y(x, z) + R0 * .62, z])
        self.J['eye'] = self.HC + c0
        c = self.HC + c0 * (sg, 1, 1)
        R = R0 * (1 + (fc['eye'] - 1) * .5)
        n, m = 10, 16
        th = np.linspace(0, math.pi * .6, n)[:, None]
        a = (np.arange(m) / m * TAU)[None]
        d = np.stack([np.sin(th) * np.cos(a), -np.cos(th) * np.ones_like(a), np.sin(th) * np.sin(a)], -1)
        b.grid(c + d * R, WHITE, 'eye.L' if sg > 0 else 'eye.R', wrap=True, kind=EYE_K, eye=d, uvscale=2.6)
        sl = math.radians(fc['slant']) * sg
        m = n_(12)
        lat = np.linspace(-1, 1, m) * math.radians(90)
        for upper in (True, False):
            sn = 1 if upper else -1
            edge = fc['lid_u'] if upper else fc['lid_l']
            end = 104 if upper else -92
            prof = [(8, -.006, 0, .9), (0, .006, .1, .75), (0, .020, .3, .05), (8, .028, .2, 0), (20, .026, 0, .3), (28, .032, 0, 0)]
            rows = [(edge + sn * o, h, rm, cv) for o, h, rm, cv in prof]
            for f in (.4, .75, 1.0):
                e0 = edge + sn * 28
                rows.append((e0 + (end - e0) * f, .030 - .02 * f, 0, .1 + .25 * f))
            P, rim, cav = [], [], []
            for el, h, rm, cv in rows:
                el = math.radians(el)
                r = R + h * (1 if upper else .8)
                p = np.stack([r * np.sin(lat), -r * np.cos(lat) * math.cos(el), r * np.cos(lat) * math.sin(el)], -1)
                cs, sq = math.cos(sl), math.sin(sl)
                p = np.stack([p[:, 0] * cs - p[:, 2] * sq, p[:, 1], p[:, 0] * sq + p[:, 2] * cs], -1)
                P.append(c + p); rim.append(np.full(m, rm * .5)); cav.append(np.full(m, cv))
            b.grid(np.stack(P), self.skin * (.93 if upper else .97), 'head', rim=np.stack(rim), cav=np.stack(cav), uvscale=1.8, kind=SKIN_K)

    def brow(self, sg):
        s, b, fc = self.s, self.b, self.fc
        k = s['brow']
        if k <= 0:
            return
        hw, hh = s['hw'], s['hh']
        pts = []
        for u, v, w in ((.16, .285, 'i'), (.32, .345, 'm'), (.52, .375, 'm'), (.72, .315, 'o')):
            dz = {'i': fc['brow_in'], 'm': fc['brow_mid'] + (fc['brow_in'] + fc['brow_out']) / 2, 'o': fc['brow_out']}[w]
            x, z = u * hw, v * hh
            pts.append((x * sg, self.front_y(x, z) - .055 - .03 * k * (1 if w != 'o' else .2) - (.02 if w == 'i' else 0), z + dz * .9))
        P = tube(pts, [.034 * k, .050 * k, .044 * k, .014 * k], seg=7, rings=9, flat=[.62] * 4, up=(0, -1, 0)) + self.HC
        b.grid(P, rgb(s['brow_col'] or s['hair'] or '#4a3526'), 'head', wrap=True, kind=HAIR_K, uvscale=1.4, cav=.1)

    def ear(self, sg):
        s, b = self.s, self.b
        k = s['ear']
        c = self.HC + np.array([sg * s['hw'] * .97, .06, .02])
        u = np.linspace(0, 1, 9)
        rows = []
        for r, o in ((.02, .02), (.06, .015), (.10, .035), (.135, .05), (.13, .02), (.08, -.02)):
            a = np.arange(12) / 12 * TAU
            rows.append(np.stack([sg * (o + .03 + .05 * np.cos(a) * r / .13), .02 + np.cos(a) * r * .85, np.sin(a) * r * 1.35 - .0 * a], -1) * k)
        P = c + np.stack(rows)
        b.grid(P if sg > 0 else P[:, ::-1], self.skin * np.array([1.02, .90, .86]), 'head', wrap=True, kind=SKIN_K, cav=np.array([.7, .55, .25, 0, 0, .3])[:, None])

    # ------------------------------------------------------------ hair, hoods and trimmings
    def shell(self, open_, grow, col, kind, rows=12, m=26, bone='head', peak=0.0, flat_back=0.0, wave=0.0, drop=0.0, rim=.5):
        """A cap of cloth or hair round the head. open_(a) is how far the opening reaches from straight ahead (a = 0 at the top)."""
        s = self.s
        m, rows = n_(m), n_(rows)
        a = np.arange(m) / m * TAU
        th0 = open_(a)
        P, cv, rm = [], [], []
        edge = [(.05, -.10, .8, 0), (.0, -.01, .3, rim), (.0, .04, 0, rim)]
        qs = [(0, h, c, r, dt) for dt, h, c, r in edge] + [(q, .04, 0, 0, 0) for q in np.linspace(0, 1, rows)[1:]]
        for q, h, c, r, dt in qs:
            th = th0 + dt + (math.pi - .02 - th0) * q
            d = np.stack([np.sin(th) * np.sin(a), -np.cos(th), np.sin(th) * np.cos(a)], -1)
            rr = self.hr(d) * grow + h
            rr = rr * (1 + wave * np.sin(a * 11 + q * 6) * smooth(0, .25, q))
            p = d * rr[:, None]
            back = smooth(.1, .6, p[:, 1])
            p[:, 1] += peak * back * smooth(-.2, .5, p[:, 2])
            p[:, 2] -= drop * back * smooth(.2, -.6, p[:, 2])
            P.append(p); cv.append(np.clip(c + (-np.sin(a * 11 + q * 6)) * wave * 9 * (q > 0), 0, .7)); rm.append(np.full(m, r))
        P = np.stack(P) + self.HC
        self.b.grid(P, col, bone, wrap=True, kind=kind, cav=np.stack(cv), rim=np.stack(rm))
        return P

    def tufts(self, P, col, bone, n, ln, flow, mir=False, r=.045, seg=4):
        """Loose locks standing out of a furry or hairy surface P (rows x columns)."""
        cen = P.reshape(-1, 3).mean(0)
        idx = self.rng.integers(0, P.shape[0] * P.shape[1], n)
        for i in idx:
            p = P.reshape(-1, 3)[i]
            out = p - (P[i // P.shape[1]].mean(0))
            out = out / max(np.linalg.norm(out), 1e-6)
            d = out * .75 + np.asarray(flow, float) + self.rng.normal(0, .22, 3)
            L = ln * self.rng.uniform(.7, 1.25)
            F.cone(self.b, p - out * .03, p + d * L, r, bone, col=col * self.rng.uniform(.82, 1.22), seg=seg, rings=3, bend=out * L * .18, mirror=mir, kind=HAIR_K)

    def lock(self, root, tip, r, col, bend=(0, 0, 0), bone='head', seg=5, rings=4):
        F.cone(self.b, root, tip, r, bone, col=col * self.rng.uniform(.85, 1.18), seg=seg, rings=rings, bend=bend, kind=HAIR_K)

    def on_skull(self, a, th, grow=1.0):
        d = np.array([math.sin(th) * math.sin(a), -math.cos(th), math.sin(th) * math.cos(a)])
        return self.HC + d * float(self.hr(d[None])[0]) * grow, d

    def hairdo(self):
        s = self.s
        if not s['hair']:
            return
        col, st, rng = rgb(s['hair']), s['hair_style'], self.rng
        if s['beard']:
            self.beard()
        if st == 'none':
            return
        if st == 'peek':                                                    # a few locks showing under a cap
            for a in np.linspace(-.85, .85, 8):
                p, d = self.on_skull(a, .98, 1.0)
                self.lock(p, p + d * .05 + np.array([.10 * math.sin(a), -.05, -.16 + .05 * rng.normal()]), .055, col, bend=d * .05)
            return
        if st == 'tonsure':
            az = np.linspace(math.radians(66), math.radians(294), 34 * HI)          # a ring of hair from ear to ear round the back
            el = np.array([.60, .56, .46, .30, .10, -.12, -.34, -.50, -.54])
            gr = np.array([-.01, .05, .085, .10, .11, .11, .09, .05, -.02])
            jag = np.interp(np.arange(len(az)), np.linspace(0, len(az), 24), rng.normal(0, .05, 24))
            P = []
            for e0, g0 in zip(el, gr):
                e1 = e0 + jag * (1 if e0 < -.3 or e0 > .5 else .2)
                d = np.stack([np.cos(e1) * np.sin(az), -np.cos(e1) * np.cos(az), np.sin(e1)], -1)
                P.append(d * (self.hr(d) + g0 * np.clip(np.sin((az - az[0]) / (az[-1] - az[0]) * math.pi) * 6, .2, 1))[:, None])
            self.b.grid(np.stack(P) + self.HC, col, 'head', kind=HAIR_K, cav=np.array([.3, 0, 0, 0, 0, 0, 0, .3, .7])[:, None])
            for i in range(30):
                a = rng.uniform(az[0], az[-1]); e0 = rng.uniform(-.45, .55)
                d = np.array([math.cos(e0) * math.sin(a), -math.cos(e0) * math.cos(a), math.sin(e0)])
                p = self.HC + d * (float(self.hr(d[None])[0]) + .08)
                self.lock(p, p + d * .10 + np.array([.05 * math.sin(a), .03, -.17]), .05, col, bend=d * .04)
            for x in (-.06, .0, .05):
                p, d = self.on_skull(x, 1.05)
                self.lock(p + (0, 0, .06), p + d * .05 + np.array([x * .8, -.02, -.06]), .032, col)
            return
        long = st in ('long', 'bun', 'braids')
        op = lambda a: np.interp(np.abs((a + math.pi) % TAU - math.pi), [0, .5, 1.1, 1.6, 2.2, math.pi], [.98, 1.0, 1.24, 1.60, 1.95, 2.1] if not long else [1.0, 1.04, 1.25, 1.5, 1.8, 1.95])
        P = self.shell(op, 1.045, col, HAIR_K, rows=9, wave=.03, rim=.2)
        n = 46
        for i in range(n):                                                   # ragged locks round the hairline and crown
            a = rng.uniform(-math.pi, math.pi)
            th = float(op(np.array([a]))[0]) + rng.uniform(.0, .75)
            p, d = self.on_skull(a, th, 1.06)
            down = np.array([.0, .02, -1.0]) if long or st == 'mop' else np.array([.25 * math.sin(a), -.35 * (abs(a) < 1), -.55])
            ln = {'mop': .36, 'long': .42, 'bun': .16, 'braids': .16}.get(st, .20) * rng.uniform(.7, 1.25)
            if abs(a) < .8 and st != 'mop':
                ln *= .7
            self.lock(p - d * .02, p + d * (.09 if st == 'mop' else .05) + down * ln, .058 if not long else .055, col, bend=d * .07)
        if st == 'long':
            for a in np.r_[np.linspace(1.25, 2.6, 9), -np.linspace(1.25, 2.6, 9)]:
                p, d = self.on_skull(a, 1.75, 1.06)
                self.lock(p, p + d * .16 + np.array([0, .05, -.70 * rng.uniform(.8, 1.2)]), .10, col, bend=d * .10 + rng.normal(0, .03, 3), rings=6)
        if st == 'bun':
            c = self.HC + np.array([0, s['hd'] + .12, .05])
            P = tube([c + (0, -.14, 0), c, c + (0, .14, -.02)], [.20, .27, .17], seg=12, rings=8, shape=lambda t, a: 1 + .06 * np.sin(a * 5 + t * 8))
            self.b.grid(P, col, 'head', wrap=True, kind=HAIR_K)

    def beard(self):
        s, rng = self.s, self.rng
        col = rgb(s['beard'])
        L = s['beard_len']
        u = np.linspace(-1, 1, 21 * HI); q = np.linspace(0, 1, 9 * HI)[:, None]
        au = np.abs(u)
        vt = np.interp(au, [0, .30, .42, .75, 1], [-.64, -.62, -.44, -.20, -.02])[None]
        vb = -(.92 + L * 1.05 * (1 - au ** 2) ** .8 - .30 * au ** 3)[None]
        V = vt + (vb - vt) * q
        X = u[None] * s['hw'] * (1.0 - .22 * smooth(-.5, -1.2, V)) * (1 - .35 * q ** 3)
        Y = np.stack([self.front_y(np.clip(np.abs(X[i]), 0, s['hw'] * .985), np.maximum(V[i], -.80) * s['hh']) for i in range(len(q))])
        puff = .095 * np.sin(np.pi * np.clip(q * .9 + .06, 0, 1)) + .03
        Y = Y - puff * (1 - .5 * au[None]) + .10 * q ** 2 - .035 * np.sin(u * 21 + q * 3) * q
        P = np.stack([X, Y, V * s['hh'] + .03 * np.sin(u * 17)[None] * q], -1) + self.HC
        self.b.grid(P, col, 'head', kind=HAIR_K, cav=np.clip(np.sin(u * 21 + q * 3) * .5 * q, 0, .6), rim=.15)
        for i in range(48):
            u = rng.uniform(-1, 1); v = rng.uniform(-1.0, -.33) if abs(u) < .55 else rng.uniform(-.80, -.02)
            if abs(u) < .34 and -.60 < v < -.40:
                continue
            x, z = u * s['hw'] * .94 * (1 - .25 * smooth(-.4, -1, v)), v * s['hh']
            y = self.front_y(x * .97, z * .96) - .10
            p = self.HC + (x, y, z)
            f = .55 + .45 * (1 - abs(u))
            self.lock(p + (0, .05, .03), p + np.array([x * .10, -.10 * f, -(.12 + L * .55 * f)]) + rng.normal(0, .02, 3), .042, col, bend=(0, -.04, 0), rings=3, seg=4)
        for sg in (1, -1):                                                  # moustache
            for k in range(4):
                x = (.03 + .055 * k) * sg
                z = -.335 * s['hh']
                p = self.HC + (x, self.front_y(abs(x), z) - .085, z - .012 * k)
                self.lock(p, p + np.array([.10 * sg, .0, -.13 - .02 * k]), .05, col, bend=(.02 * sg, -.03, 0), rings=3)

    def cape(self, col, z0, z1, flare, jag, bone_top='chest', fold=1.0, kind=CLOTH, open_=0.0, rows=11, off0=.05, wrinkles=2.2):
        """Cloth hanging from the neck over the shoulders: cowls, shawls and cloaks."""
        m = n_(28)
        rows = n_(rows)
        s = self.s
        a = np.arange(m) / m * TAU
        q = np.linspace(0, 1, rows)[:, None]
        jg = np.interp(np.arange(m) / m, np.linspace(0, 1, 31), np.r_[(j := self.rng.normal(0, jag, 30)), j[0]])
        z0 = z0 - .36 * np.clip(np.cos(a), 0, 1) ** 1.2                    # dips under the chin
        Z = z0 + (z1 - z0) * q ** .8 + jg * smooth(.6, 1, q)
        if open_:                                                          # hangs lower at the back and points at the front
            Z = Z - (z0.max() - z1) * .55 * open_ * smooth(.3, 1, q) * np.exp(-((np.cos(a) + 1) / .5) ** 2)
        A = np.repeat(a[None], rows, 0)
        body = self.surf(A, np.minimum(Z, self.sh + .36), 0, False)
        nr = np.stack([np.sin(a) * s['hw'] * 1.02, -np.cos(a) * s['hd'] * np.where(np.cos(a) > 0, .74, .98) + self.HC[1] * .9, np.zeros(m)], -1)
        tight = smooth(self.sh - .05, self.HC[2] - .62, Z)[..., None]
        P = body * (1 - tight) + (nr[None] + np.stack([np.zeros_like(Z)] * 3, -1)) * tight
        P[..., 2] = Z
        arm = np.abs(np.sin(A)) ** 3 * smooth(self.sh + .1, self.sh - .7, Z)       # room for the arms
        out = off0 * smooth(0, .3, q) + flare * q + .30 * arm
        rip = fold * (.022 * np.sin(q * 9 * wrinkles + 2.2 * np.cos(A)) * (1 - q * .5) + .045 * q * np.sin(A * 8 + 1.2))
        ctr = np.stack([np.zeros_like(Z), self.lean(Z), Z], -1)
        dirn = P - ctr
        dirn[..., 2] = 0
        dirn /= np.maximum(np.linalg.norm(dirn, axis=-1, keepdims=True), 1e-6)
        P = P + dirn * (out + rip)[..., None]
        cav = np.clip(-rip * 16, 0, .7); rm = np.clip(rip * 9, 0, .4)
        rm[-1] = .7
        P = np.concatenate([P, (P[-1] - dirn[-1] * .08 + (0, 0, .03))[None]])
        cav = np.concatenate([cav, np.ones((1, m)) * .8]); rm = np.concatenate([rm, np.zeros((1, m))])
        z = P[..., 2]
        hd = smooth(self.sh + .15, self.HC[2] - .45, z)
        low = smooth(self.sh - .1, self.sh - 1.0, z) * np.abs(np.sin(np.concatenate([A, A[-1:]]))) ** 2 * .45
        x = P[..., 0]
        w = {'head': Full(hd), 'chest': Full((1 - hd) * (1 - low)), 'upper.L': Full(low * (x > 0) * (1 - hd)), 'upper.R': Full(low * (x <= 0) * (1 - hd))}
        self.b.grid(P, col, w, wrap=True, kind=kind, cav=cav, rim=rm)
        return P

    def band(self, z, off, h, col, kind, r=.05):
        m = 30
        a = np.arange(m) / m * TAU
        rows = [self.surf(a, z + dz, off + o) for dz, o in ((h, -.03), (h * .9, .02), (0, .035), (-h * .9, .02), (-h, -.03))]
        P = np.stack(rows)
        self.b.grid(P, col, self.w2(P), wrap=True, kind=kind, rim=np.array([0, .6, 0, .6, 0])[:, None], cav=np.array([.7, 0, 0, 0, .7])[:, None])

    def dress(self):
        s, b, rng = self.s, self.b, self.rng
        wz = s['waist_z']
        if s['apron']:
            top, bot, half = s['apron']
            q = np.linspace(0, 1, 12 * HI)
            u = np.linspace(-1, 1, 11 * HI)
            z = top + (bot - top) * q[:, None] + .05 * np.sin(u * 7)[None] * smooth(.85, 1, q)[:, None]
            wid = np.where(q[:, None] < (top - wz) / (top - bot), half * .72, half)
            self.sheet(u[None] * wid, z, .055, rgb(s['apron_col']), kind=LEATHER if s['apron_col'][1] < '9' and s.get('apron_leather') else CLOTH, cav=.10 * np.abs(np.sin(u * 9))[None] * np.ones_like(z), rim=np.maximum((np.abs(u) > .95)[None] * .6, (q > .97)[:, None] * .7))
        if s['belt']:
            c = rgb(s['belt'])
            if s['rope']:
                self.band(wz, .03, .055, rgb('#b08d5a'), HAIR_K)
                p = self.surf(np.array([.25]), np.array([wz]), .08)[0]
                for dx, ln in ((0, 1.0), (.09, .8)):
                    b.grid(tube([p + (dx, 0, 0), p + (dx, -.04, -ln / 2), p + (dx + .02, -.05, -ln)], [.045, .04, .055], seg=6, rings=8), rgb('#b08d5a'), 'hips', wrap=True, kind=HAIR_K)
            else:
                self.band(wz, .035, .095, c, LEATHER)
                p = self.surf(np.array([0.0]), np.array([wz]), .10)[0]
                an = np.linspace(0, TAU, 12, endpoint=False)
                ring = np.stack([np.cos(an) * .15, np.zeros(12), np.sin(an) * .14], -1) + p
                b.grid(tube(None, [.026] * 13, seg=5, path=np.vstack([ring, ring[:1]]), up=(0, 1, 0), caps=(False, False)), rgb('#8d8672'), 'spine', wrap=True, kind=METAL)
                q0 = self.surf(np.array([.16]), np.array([wz]), .09)[0]
                b.grid(tube([q0, q0 + (.03, -.03, -.35), q0 + (.05, -.02, -.66)], [.10, .10, .075], seg=6, rings=6, flat=[.25] * 3, up=(0, -1, 0)), c, 'hips', wrap=True, kind=LEATHER, rim=.2)
        for ang, c, tip in s.get('herbs', ()):                               # bunches of herbs tied to the belt
            p = self.surf(np.array([ang]), np.array([wz - .05]), .12)[0]
            for i in range(9):
                e = p + np.array([rng.normal(0, .10), -.05 + rng.normal(0, .03), -.62 - rng.uniform(0, .25)])
                F.cone(b, e, p, .055, 'hips', col=rgb(c) * rng.uniform(.8, 1.25), seg=5, rings=4, bend=(rng.normal(0, .04), -.05, 0), kind=CLOTH)
                b.grid(tube([e + (0, 0, .10), e, e - (0, 0, .10)], [.03, .055, .02], seg=5, rings=4), rgb(tip), 'hips', wrap=True)
        if s['pouch']:
            for sd in s['pouch']:
                p = self.surf(np.array([sd]), np.array([wz - .42]), .12)[0]
                n = p * (1, 1, 0); n /= np.linalg.norm(n)
                P = tube([p + (0, 0, .30), p + (0, 0, .12), p - (0, 0, .18), p - (0, 0, .34)], [.17, .26, .30, .20], seg=12, rings=9, flat=[.45, .5, .55, .5], up=n)
                b.grid(P, rgb('#6e4a2a'), 'hips', wrap=True, kind=LEATHER, rim=.15, cav=.05)
                P = tube([p + n * .10 + (0, 0, .28), p + n * .15 + (0, 0, .10), p + n * .15 + (0, 0, -.08)], [.24, .28, .20], seg=10, rings=6, flat=[.22] * 3, up=n)
                b.grid(P, rgb('#5a3a20'), 'hips', wrap=True, kind=LEATHER, rim=.4)
        for ang, z, w, c in s['patches']:
            u = np.linspace(-1, 1, 5)
            self.sheet(ang + u[None] * w, z + np.linspace(1, -1, 5)[:, None] * w * .95 + .02 * np.sin(u * 5)[None], .022, rgb(c), rim=np.maximum(np.abs(u)[None] > .9, np.abs(u)[:, None] > .9) * .8)
        if s['fur']:
            fc = rgb(s['fur'])
            m = 26 * HI
            a = np.arange(m) / m * TAU
            path = self.surf(a, self.sh + .02 - .10 * np.abs(np.sin(a)) - .30 * np.exp(-((a + math.pi) % TAU - math.pi) ** 2 / .16), .05, False)
            P = self.ring_tube(path, .27, fc, 'chest', 10)
            self.tufts(P, fc, 'chest', 64, .26, (0, 0, -.6), r=.055)
            z = np.linspace(self.sh - .45, s['hem_z'] + .05, 16)
            path = self.surf(np.full(16, .02), z, .06)
            P = tube(None, [.17] * 16, seg=8, path=path, up=(0, -1, 0), flat=[.7] * 2)
            b.grid(P, fc, self.w2(P), wrap=True, kind=HAIR_K, cav=0)
            self.fur_on(P, fc, 30)
            if s['hem_fur']:
                path = self.surf(a, np.full(m, s['hem_z'] + .08), .0)
                P = self.ring_tube(path, .17, fc, None, 8)
                self.fur_on(P, fc, 40)
        if s['cross']:
            an = np.linspace(-1.0, 1.0, 13)
            path = self.surf(an * 1.0, self.sh + .22 - .72 * np.cos(an * 1.57) ** 1.0, .13, False)
            b.grid(tube(None, [.022] * 13, seg=5, path=path), rgb('#7a5a34'), 'chest', wrap=True, kind=LEATHER)
            c = path[6] + (0, -.06, -.28)
            for p, q in ((c + (0, 0, .26), c - (0, 0, .36)), (c + (-.20, 0, .06), c + (.20, 0, .06))):
                b.grid(tube([p, (p + q) / 2, q], [.062] * 3, seg=6, rings=4), rgb('#7d4f28'), 'chest', wrap=True, kind=WOOD, rim=.3)

    def fur_on(self, P, col, n):
        w = self.w2(P)
        idx = self.rng.integers(0, P.shape[0] * P.shape[1], n)
        for i in idx:
            r, c = divmod(int(i), P.shape[1])
            p = P[r, c]
            out = p - P[r].mean(0); out /= max(np.linalg.norm(out), 1e-6)
            bone = max(((k, v.a[r, c]) for k, v in w.items()), key=lambda q: q[1])[0]
            F.cone(self.b, p - out * .02, p + (out * .7 + (0, 0, -.5) + self.rng.normal(0, .2, 3)) * .17, .045, bone, col=col * self.rng.uniform(.82, 1.2), seg=4, rings=3, kind=HAIR_K)

    def ring_tube(self, path, r, col, bone, seg):
        m = len(path)
        T = np.roll(path, -1, 0) - np.roll(path, 1, 0)
        T /= np.linalg.norm(T, axis=1)[:, None]
        N = np.tile([0, 0, 1.0], (m, 1)); N -= T * (N * T).sum(1)[:, None]; N /= np.linalg.norm(N, axis=1)[:, None]
        B = np.cross(T, N)
        a = np.arange(seg) / seg * TAU
        rr = r * (1 + .07 * np.sin(np.arange(m) * 2.4))[:, None]
        P = path[:, None] + (rr[..., None] * (np.cos(a)[None, :, None] * N[:, None] + np.sin(a)[None, :, None] * B[:, None]))
        Q = P.transpose(1, 0, 2)
        Q = np.concatenate([Q, Q[:1]])
        self.b.grid(Q, col, bone or self.w2(Q), wrap=True, kind=HAIR_K)
        return P

    def headgear(self):
        s, b = self.s, self.b
        hd = s['hood']
        if hd:
            col = rgb(hd)
            st = s['hood_style']
            ab = lambda a: np.abs((a + math.pi) % TAU - math.pi)
            if st in ('hood', 'veil'):
                op = lambda a: np.interp(ab(a), [0, .6, 1.3, 2.0, 2.7, math.pi], [.84, .90, 1.00, 1.08, 1.20, 1.25])
                self.shell(op, 1.10, col, CLOTH, peak=.20 if st == 'hood' else .05, wave=.010, drop=.25)
                self.cape(rgb(s['cowl'] or hd), self.HC[2] - .42 * s['hh'], self.sh - s['cowl_len'], .03, .05, rows=12, off0=.12)
            elif st == 'coif':
                op = lambda a: np.interp(ab(a), [0, .7, 1.3, 1.9, 2.4, math.pi], [.94, .97, 1.08, 1.28, 1.75, 2.0])
                self.shell(op, 1.075, col, CLOTH, wave=.012)
            elif st == 'cap':
                op = lambda a: np.interp(ab(a), [0, .7, 1.4, 2.0, math.pi], [1.02, 1.05, 1.42, 1.75, 1.9])
                self.shell(op, 1.10, col, CLOTH, wave=.03, peak=.22)
        if s['liripipe']:
            c = self.HC
            P = tube([c + (0, .45, .42), c + (.10, .85, .15), c + (.24, 1.0, -.7), c + (.30, 1.05, -1.9), c + (.30, 1.05, -3.0)], [.30, .22, .20, .20, .17], seg=10, rings=16, flat=[.7, .45, .35, .35, .3], up=(0, 1, 0))
            t = np.linspace(0, 1, len(P))
            w = smooth(.2, .5, t)
            b.grid(P, rgb(hd), {'head': 1 - w, 'chest': w}, wrap=True)
        if s['hat']:
            self.beak()

    def beak(self):
        s, b, c = self.s, self.b, self.HC
        lea, hat = rgb('#7d5230'), rgb('#2f2a26')
        self.shell(lambda a: np.interp(np.abs((a + math.pi) % TAU - math.pi), [0, 1.5, math.pi], [.05, .05, .05]), 1.07, lea * .9, LEATHER, rim=0)
        P = tube([c + (0, -.36, -.06), c + (0, -.72, -.06), c + (0, -1.10, -.20), c + (0, -1.34, -.52), c + (0, -1.36, -.78)], [.36, .29, .20, .11, .02], seg=14 * HI, rings=16 * HI, up=(0, 0, 1), flat=[1.1, 1.1, 1.05, 1, 1])
        t = np.linspace(0, 1, len(P))[:, None]
        an = np.arange(P.shape[1]) / P.shape[1] * TAU
        seam = np.exp(-((np.abs(np.cos(an)) - .15) / .07) ** 2)[None] * smooth(.95, .6, t)
        b.grid(P, lea * 1.25, 'head', wrap=True, kind=LEATHER, cav=seam * .8, rim=.25)
        for sg in (1, -1):
            e = c + (sg * .25, -.52, .16)
            self.J['eye'] = c + (.25, -.52, .16)
            n = np.array([sg * .35, -.93, .05])
            u = np.cross(n, (0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(u, n)
            a = np.arange(16) / 16 * TAU
            rows = [e + n * h + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * r for r, h in ((.20, -.08), (.215, .02), (.205, .09), (.165, .10), (.155, .05))]
            b.grid(np.stack(rows), rgb('#7a5a30'), 'head', wrap=True, kind=METAL, rim=.4)
            rows = [e + n * h + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) * r for r, h in ((.158, .05), (.10, .085), (.01, .10))]
            b.grid(np.stack(rows), rgb('#8fc4be'), 'head', wrap=True, kind=WET)
        a = np.arange(30) / 30 * TAU
        base = c + (0, .02, s['hh'] * .52)
        def ringz(r, z, tilt=.05):
            return base + np.stack([np.cos(a) * r, np.sin(a) * r * .95, z + tilt * np.cos(a * 2) + .03 * np.sin(a * 5)], -1)
        P = np.stack([ringz(.45, -.05), ringz(.80, -.04), ringz(1.12, .0), ringz(1.15, .03), ringz(1.10, .06), ringz(.80, .03), ringz(.54, .04), ringz(.52, .20, .0), ringz(.50, .50, .02), ringz(.53, .60, .02), ringz(.47, .65, .02), ringz(.20, .62, .0), ringz(.01, .62, 0)])
        b.grid(P, hat, 'head', wrap=True, kind=LEATHER, rim=np.array([0, 0, .5, .9, .4, 0, 0, 0, .1, .8, .2, 0, 0])[:, None], cav=np.array([.6, .2, 0, 0, 0, .1, .8, .3, 0, 0, 0, .2, .2])[:, None])
        P = np.stack([ringz(.545, .06, 0), ringz(.555, .10, 0), ringz(.55, .17, 0), ringz(.52, .19, 0)])
        b.grid(P, rgb('#7a4a24'), 'head', wrap=True, kind=LEATHER, rim=.3)

    def build(self):
        s = self.s
        self.tunic(); self.arms(); self.legs(); self.neck(); self.head()
        self.rng = np.random.default_rng(7)
        self.hairdo(); self.dress()
        if s['shawl']:
            self.cape(rgb(s['shawl']), self.sh + .36, self.sh - s['shawl_len'], .10, .07, open_=.55, rows=13, off0=.15, kind=HAIR_K if s.get('shawl_fur') else CLOTH, wrinkles=1.6)
        self.headgear()
        return self.b

    def neck(self):
        s = self.s
        c = self.HC
        P = tube([(0, self.top_y + .06, self.sh + .05), (0, (self.top_y + c[1]) / 2 + .10, (self.sh + c[2]) / 2 - .05), (0, c[1] + .08, c[2] - .25)], [.40, .33, .33], seg=12, rings=6)
        t = np.linspace(0, 1, len(P))
        w = smooth(.3, .9, t)
        self.b.grid(P, self.skin * .92, {'chest': 1 - w, 'head': w}, wrap=True, kind=SKIN_K, cav=.15)

    def skeleton(self):
        J, HC, s = self.J, self.HC, self.s
        ty = self.top_y
        out = {'root': ((0, 0, 0), (0, 0, .6), None), 'hips': ((0, 0, 2.55), (0, 0, 3.0), 'root'), 'spine': ((0, .02, 3.0), (0, ty * .4, 3.7), 'hips'),
               'chest': ((0, ty * .4, 3.7), (0, ty, self.sh), 'spine'), 'head': ((0, ty * .5 + HC[1] * .5 + .1, self.sh + .20), (0, HC[1], HC[2] + .5), 'chest')}
        for g, S in ((1, '.L'), (-1, '.R')):
            f = lambda p: (p[0] * g, p[1], p[2])
            add = lambda n, a, z, par: out.__setitem__(n + S, (f(a), f(z), par))
            add('eye', J['eye'], J['eye'] + np.array([0, -.3, 0]), 'head')
            add('upper', J['shoulder'], J['elbow'], 'chest'); add('lower', J['elbow'], J['wrist'], 'upper' + S); add('hand', J['wrist'], J['palm'], 'lower' + S)
            k = J['wrist'] + (J['palm'] - J['wrist']) * .85
            add('grip', k, k + np.array([0, 0, -.3]), 'hand' + S)
            q = J['wrist'] + np.array([-.02, -.16, -.12]); add('thumb', q, q + np.array([0, -.1, -.2]), 'hand' + S)
            add('thigh', J['hip'], J['knee'], 'hips'); add('shin', J['knee'], J['ankle'], 'thigh' + S); add('foot', J['ankle'], J['ankle'] + np.array([.1, -.6, -.25]), 'shin' + S)
        return out


class Full:
    """Weights given for every point of a grid, not only for every row."""
    def __init__(self, a):
        self.a = np.asarray(a, float)


_grid = Builder.grid
def grid(self, P, col, bone, **k):
    if isinstance(bone, dict) and any(isinstance(v, Full) for v in bone.values()):
        base = self.n
        _grid(self, P, col, '_tmp', **k)
        del self.w['_tmp']
        for name, v in bone.items():
            self.w.setdefault(name, []).extend((base + i, float(x)) for i, x in enumerate(v.a.reshape(-1)) if x > 1e-3)
    else:
        _grid(self, P, col, bone, **k)
if not getattr(Builder, 'full', False):
    Builder.grid, Builder.full = grid, True

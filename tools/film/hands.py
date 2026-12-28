"""Fits resting hands to every person: together in front, just below the stomach. Writes src/scene/hands.json.
flatpak run --filesystem=$PWD org.blender.Blender -b --factory-startup -P $PWD/tools/film/hands.py -- [name ...]"""
import sys, os, json, random
want = sys.argv[sys.argv.index('--') + 1:]; __file__ = os.path.dirname(os.path.abspath(__file__)) + '/film.py'; sys.argv = ['x', '--', 'none', 'none']
src = open(__file__).read().split('secs, make = SHOTS[SHOT]')[0]; exec(compile(src, __file__, 'exec'))
from mathutils.bvhtree import BVHTree
NAMES = 'physician impostor hob agnes walter wisewoman apprentice priest lord sailor shepherd baker oldman smith alewife spinner oldwoman fieldwoman reaper'.split()
FILE = ROOT + '/src/scene/hands.json'; table = json.load(open(FILE)) if os.path.exists(FILE) else {}
c3 = CI.to_3x3(); eul = lambda v: Euler([math.radians(a) for a in v], 'ZXY').to_matrix()
for name in want or NAMES:
    got = load(RAW + name + '.glb'); rig = next(o for o in got if o.type == 'ARMATURE'); meshes = [o for o in got if o.type == 'MESH' and o.parent == rig]
    G = lambda v: c3 @ Vector(v); B = lambda n: rig.data.bones.get(n) or rig.data.bones.get(n[:-1] + '.' + n[-1]); pts, faces, arm = [], [], []
    for o in meshes:
        names = [g.name.replace('.', '') for g in o.vertex_groups]; m = rig.matrix_world.inverted() @ o.matrix_world; off = len(pts); hard = []
        for v in o.data.vertices: w = sum(g.weight for g in v.groups if names[g.group][:5] in ('upper', 'lower') or names[g.group][:4] == 'hand'); hard.append(w > .35); pts.append(G(m @ v.co))
        faces += [[off + i for i in f.vertices] for f in o.data.polygons if not any(hard[i] for i in f.vertices)]; arm += [(pts[off + v.index], names[max(v.groups, key=lambda g: g.weight).group]) for v in o.data.vertices if v.groups and hard[v.index]]
    tree = BVHTree.FromPolygons(pts, faces)
    def front(x, y): h = tree.ray_cast(Vector((x, y, 20)), Vector((0, 0, -1))); return h[0].z if h[0] else -9
    hip, neck = G(B('thighL').head_local).y, G(B('head').head_local).y; out = {}
    for s, side in ((1, 'L'), (-1, 'R')):
        A0, E0, W0 = (G(B(k + side).head_local) for k in ('upper', 'lower', 'hand')); tips = [p for p, n in arm if n == 'hand' + side]; T0 = sum(tips, Vector()) / len(tips); T0 = W0 + (T0 - W0) * 1.0
        thick = max(.16, max(abs(p.z - T0.z) for p in tips) * .42); y = hip + (neck - hip) * .16
        aim_at = Vector((s * .10, y + (.05 if s < 0 else -.05), 0)); aim_at.z = max(front(aim_at.x + d, aim_at.y + e) for d in (-.2, 0, .2) for e in (-.15, 0, .15)) + thick + (.16 if s < 0 else .0)
        def fk(q):
            U, Lo, Ha = eul(q[0:3]), eul((q[3], q[4], 0)), eul((q[5], q[6], 0)); R1 = U; R2 = U @ Lo; R3 = R2 @ Ha; e = A0 + R1 @ (E0 - A0); w = e + R2 @ (W0 - E0); return e, w, w + R3 @ (T0 - W0)
        def cost(q):
            e, w, t = fk(q); k = (t - aim_at).length_squared * 12
            for u in (.25, .5, .75, 1.0): p = e.lerp(w, u); k += max(0, front(p.x, p.y) + thick * .95 - p.z) ** 2 * 6 if abs(p.x) < 3 else 0
            k += max(0, abs(A0.x) + .02 - abs(e.x)) ** 2 * 3 + max(0, q[0] + 0) ** 2 * .0004 + sum(v * v for v in q[:3]) * .00004 + (q[5] ** 2 + q[6] ** 2) * .00025 + max(0, w.y - e.y - .1) ** 2
            return k
        r = random.Random(4); best = None
        for start in ((-12, 0, -s * 8, -60, -s * 45, 0, 0), (-25, -s * 10, -s * 10, -45, -s * 60, 0, 0), (0, s * 10, 0, -70, -s * 50, 0, 0)):
            q, k, step = list(start), cost(start), 14.0
            for i in range(2600):
                j = [v + r.gauss(0, step) * (r.random() < .5) for v in q]; j[0] = max(-45, min(25, j[0])); j[1] = max(-40, min(40, j[1])); j[2] = max(-40, min(40, j[2])); j[3] = max(-125, min(0, j[3])); j[4] = max(-85, min(85, j[4])); j[5] = max(-35, min(35, j[5])); j[6] = max(-35, min(35, j[6])); kk = cost(j)
                if kk < k: q, k = j, kk
                step = max(.4, step * .9985)
            if best is None or k < best[0]: best = (k, q)
        k, q = best; q = [round(v, 1) for v in q]; e, w, t = fk(q); out['upper' + side] = q[:3]; out['lower' + side] = [q[3], q[4], 0]; out['hand' + side] = [q[5], q[6], 0]
        print('##', name, side, f'miss {(t - aim_at).length:.2f}', f'cost {k:.3f}', 'angles', q, flush=True)
    table[name] = out
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
json.dump(table, open(FILE, 'w'), indent=0, separators=(',', ':')); print('## done')

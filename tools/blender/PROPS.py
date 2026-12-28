"""Builds one set of props into one model with a named node for each object. STAGE 'look' or 'full'."""
WHO, STAGE = 'house', 'look'
import importlib, sys
import bpy, bmesh, numpy as np
sys.path.insert(0, '/home/theo/Claude/black-death-game/tools/blender')
import flea, flea_stage as st, flea_bake as fb, folk, kit, shapes, props
for m in (flea, st, fb, folk, kit, shapes, props):
    importlib.reload(m)
N = props.SETS[WHO][0]
sc = kit.studio(12, 3)
spans = props.build(WHO)[1]
low, lb = kit.to_mesh(WHO, lambda _: props.build(WHO)[0])
sc.collection.objects.link(low); kit.recalc(low, lb)
if STAGE == 'full':
    hi, hb = kit.to_mesh(WHO + '_fine', lambda _: props.build(WHO)[0], None, ref=lb); sc.collection.objects.link(hi); kit.recalc(hi, hb)
    kit.bake(low, hi, lb, WHO, N, ao_samples=10); hi.hide_render = True
else:
    low.data.materials.append(kit.material('Folk_paint', kit.folk_paint))
parts, tris = [], {}
for name, a, z, off in spans:
    o = low.copy(); o.data = low.data.copy(); o.name = o.data.name = name; sc.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not a <= v.index < z], context='VERTS')
    bm.to_mesh(o.data); bm.free()
    o.vertex_groups.clear()
    if STAGE == 'full':
        kit.clean(o)
    o.data.transform(__import__('mathutils').Matrix.Translation([-v for v in off]))
    o.data.calc_loop_triangles(); tris[name] = len(o.data.loop_triangles); parts.append(o)
low.hide_render = True
if STAGE == 'full':
    kit.export(parts, WHO, parts[0], morph=False)
# contact sheet: each object scaled to fit its own square
cols = 4
for i, o in enumerate(parts):
    V = np.array([v.co for v in o.data.vertices]); lo, h = V.min(0), V.max(0); s = 2.6 / max(h - lo); c = (lo + h) / 2
    o.scale = (s, s, s); o.rotation_euler = (0.0, 0, -.55); r = np.array([c[0] * np.cos(.55) + c[1] * np.sin(.55), -c[0] * np.sin(.55) + c[1] * np.cos(.55), c[2]])
    o.location = ((i % cols) * 3.1 - 4.65 - r[0] * s, -r[1] * s, 8.2 - (i // cols) * 3.1 - r[2] * s)
cam = sc.objects['FS_front']; cam.data.ortho_scale = 12.6; cam.location.z = 5.4 + 2.6; cam.location.y = -30
cam.rotation_euler.x = 1.5708 - .10
kit.shots(WHO, (('front', 1000, 760),))
result = {'set': WHO, 'tris': tris}

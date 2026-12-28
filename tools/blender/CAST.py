"""Builds one person: WHO is a name from folk_cast.CAST. STAGE 'look' stops after a quick picture; 'full' bakes and exports."""
WHO, STAGE, SIZE = 'physician', 'look', 1024
import importlib, sys, time
import bpy
sys.path.insert(0, '/home/theo/Claude/black-death-game/tools/blender')
import flea, flea_stage as st, flea_bake as fb, folk, folk_cast, kit
for m in (flea, st, fb, folk, folk_cast, kit):
    importlib.reload(m)
folk.LO = 1.0 if WHO in folk_cast.MAIN else .78
t0 = time.time()
spec = folk_cast.CAST[WHO]
sc = kit.studio()
build = lambda fc: folk.Person(spec, fc).build()
faces = {k: v for k, v in folk.FACES.items()} if not spec.get('hat') else None
low, lb = kit.to_mesh(WHO, build, faces if STAGE == 'full' else ({'fear': folk.FACES['fear'], 'smug': folk.FACES['smug']} if faces else None))
sc.collection.objects.link(low); kit.recalc(low, lb)
low.data.calc_loop_triangles()
tris = len(low.data.loop_triangles)
if STAGE == 'look':
    low.data.materials.append(kit.material('Folk_paint', kit.folk_paint))
    face_cam = sc.objects['FS_face']; face_cam.data.ortho_scale = 2.4
    p = folk.Person(spec); face_cam.location.z = p.HC[2] + .05
    kit.shots(WHO, (('front', 420, 620), ('side', 420, 620), ('back', 420, 620), ('face', 620, 620)))
else:
    folk.HI = 2
    hi, hb = kit.to_mesh(WHO + '_fine', build, None, ref=lb)
    folk.HI = 1
    sc.collection.objects.link(hi); kit.recalc(hi, hb)
    kit.bake(low, hi, lb, WHO, SIZE)
    p = folk.Person(spec); p.build()
    rig = kit.rig(low, p.skeleton(), sc.collection)
    parts = kit.split_head(low, sc.collection, ('head', 'eye.L', 'eye.R'))
    hi.hide_render = low.hide_render = True
    kit.shots(WHO, (('front', 420, 620), ('hero', 620, 620)))
    tris = kit.export(parts + [rig], WHO, rig)
result = {'who': WHO, 'tris': tris, 'secs': round(time.time() - t0, 1), 'verts': lb.n, 'height': float(max(v[:, 2].max() for v in lb.v))}

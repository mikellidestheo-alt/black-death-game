"""Builds one animal. STAGE 'look' or 'full', as in CAST.py."""
WHO, STAGE, SIZE = 'rat', 'look', 1024
import importlib, sys, time
import bpy, numpy as np
sys.path.insert(0, '/home/theo/Claude/black-death-game/tools/blender')
import flea, flea_stage as st, flea_bake as fb, folk, kit, shapes, beasts
for m in (flea, st, fb, folk, kit, shapes, beasts):
    importlib.reload(m)
def make(_):
    shapes.reseed(); beasts.rng = shapes.rng
    return beasts.BEASTS[WHO]()[0]
b0 = make(None); V = np.concatenate(b0.v); lo, hi_ = V.min(0), V.max(0); size = max(hi_[2], hi_[1] - lo[1]) * 1.1
sc = kit.studio(size, (hi_[2] + lo[2]) / 2)
sc.objects['FS_side'].location.y = (lo[1] + hi_[1]) / 2
low, lb = kit.to_mesh(WHO, make)
sc.collection.objects.link(low); kit.recalc(low, lb)
low.data.calc_loop_triangles(); tris = len(low.data.loop_triangles)
views = (('front', 420, 420), ('side', 420, 420), ('back', 420, 420), ('hero', 420, 420))
if STAGE == 'look':
    low.data.materials.append(kit.material('Folk_paint', kit.folk_paint)); kit.shots(WHO, views)
else:
    hi, hb = kit.to_mesh(WHO + '_fine', make, None, ref=lb); sc.collection.objects.link(hi); kit.recalc(hi, hb)
    hi.modifiers.new('fine', 'SUBSURF').render_levels = 1
    kit.bake(low, hi, lb, WHO, SIZE)
    shapes.reseed(); beasts.rng = shapes.rng
    rig = kit.rig(low, beasts.BEASTS[WHO]()[1], sc.collection)
    kit.clean(low); hi.hide_render = True
    kit.shots(WHO, views)
    tris = kit.export([low, rig], WHO, rig)
result = {'who': WHO, 'tris': tris}

"""Puts the flea in a fresh 'FleaStudio' scene with a painted material, lights and cameras lined up with picture 01."""
import importlib, math, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector

ROOT = '/home/theo/Claude/black-death-game'
if ROOT + '/tools/blender' not in sys.path:
    sys.path.insert(0, ROOT + '/tools/blender')
import flea
importlib.reload(flea)

def fresh_scene():
    old = bpy.data.scenes.get('FleaStudio')
    sc = bpy.data.scenes.new('FleaStudioNew')
    bpy.context.window.scene = sc
    if old:
        for o in list(old.objects):
            bpy.data.objects.remove(o)
        bpy.data.scenes.remove(old)
    sc.name = 'FleaStudio'
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.lights, bpy.data.cameras, bpy.data.worlds):
        for d in list(coll):
            if d.users == 0 and d.name != 'Flea_paint' and d.name.startswith(('Flea', 'FS_')):
                coll.remove(d)
    return sc

class Nodes:
    """Tiny helper so the material reads as a recipe."""
    def __init__(self, mat):
        self.t = mat.node_tree
        self.n, self.l = self.t.nodes, self.t.links
        self.n.clear()
    def add(self, kind, _in=None, **props):
        nd = self.n.new(kind)
        for k, v in props.items():
            setattr(nd, k, v)
        for k, v in (_in or {}).items():
            self.put(nd.inputs[k], v)
        return nd
    def put(self, sock, v):
        if hasattr(v, 'is_output'):
            self.l.new(v, sock)
        else:
            sock.default_value = v
    def attr(self, name):
        return self.add('ShaderNodeAttribute', attribute_name=name)
    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        nd = self.add('ShaderNodeMath', operation=op, use_clamp=clamp)
        for s, v in zip(nd.inputs, (a, b, c)):
            self.put(s, v)
        return nd.outputs[0]
    def mix(self, f, a, b, mode='MIX'):
        nd = self.add('ShaderNodeMix', data_type='RGBA', blend_type=mode, clamp_factor=True)
        self.put(nd.inputs[0], f); self.put(nd.inputs[6], a); self.put(nd.inputs[7], b)
        return nd.outputs[2]
    def step(self, v, a, b):
        nd = self.add('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP')
        for k, x in zip(('Value', 'From Min', 'From Max'), (v, a, b)):
            self.put(nd.inputs[k], x)
        return nd.outputs[0]

def c4(h, k=1.0):
    return (*[float(x) * k for x in flea.rgb(h)], 1.0)

def painted():
    """Worn bronze-brown shell, wrinkled skin, wet eyes: colour, roughness and relief all from noise and the part tags."""
    import hashlib, inspect
    stamp = hashlib.md5(inspect.getsource(painted).encode()).hexdigest()
    old = bpy.data.materials.get('Flea_paint')
    if old and old.get('stamp') == stamp:            # unchanged: keep it, so Blender need not rebuild its shaders
        return old, None
    if old:
        old.name = 'Flea_paint_old'
    m = bpy.data.materials.new('Flea_paint')
    m['stamp'] = stamp
    if not m.node_tree:
        m.use_nodes = True
    k = Nodes(m)
    rest = k.attr('rest').outputs['Vector']
    col = k.attr('col').outputs['Vector']
    rim, cav, kind = (k.attr(n).outputs['Fac'] for n in ('rim', 'cav', 'kind'))
    noise = lambda s, d=6, r=.6, w=0.0: k.add('ShaderNodeTexNoise', {'Vector': rest, 'Scale': s, 'Detail': d, 'Roughness': r, 'Distortion': w}).outputs[0]
    is_eye = k.math('COMPARE', kind, 1, .3)
    is_wet = k.math('COMPARE', kind, 2, .3)
    is_claw = k.math('COMPARE', kind, 3, .3)
    skin = k.math('COMPARE', kind, 4, .3)
    folds = k.math('ADD', k.math('MULTIPLY', skin, .8), .2)
    plain = k.math('SUBTRACT', 1, k.math('ADD', is_eye, k.math('ADD', is_wet, is_claw)), clamp=True)

    big, mid, fine = noise(1.6, 4), noise(4.2, 4, .52, .5), noise(18, 3, .5)
    warp = k.add('ShaderNodeVectorMath', {0: rest, 1: k.add('ShaderNodeVectorMath', {0: k.add('ShaderNodeTexNoise', {'Vector': rest, 'Scale': 3.0, 'Detail': 4.0}).outputs[1], 1: (.35, .35, .35)}, operation='MULTIPLY').outputs[0]}, operation='ADD').outputs[0]
    cell = k.add('ShaderNodeTexVoronoi', {'Vector': warp, 'Scale': 2.3}, feature='DISTANCE_TO_EDGE').outputs[0]
    crack = k.math('MULTIPLY', k.step(cell, .022, .004), k.step(big, .52, .66))
    pit_d = k.add('ShaderNodeTexVoronoi', {'Vector': warp, 'Scale': 7.5, 'Randomness': 1.0})
    pit = k.math('MULTIPLY', k.step(pit_d.outputs[0], .20, .10), k.step(noise(2.6, 3), .53, .62))
    wr = k.add('ShaderNodeTexNoise', {'Vector': k.add('ShaderNodeVectorMath', {0: rest, 1: (6, 6, 19)}, operation='MULTIPLY').outputs[0], 'Scale': 1.0, 'Detail': 5.0, 'Distortion': 1.1}).outputs[0]
    wrinkle = k.step(k.math('ABSOLUTE', k.math('SUBTRACT', wr, .5)), .045, .0)

    pit = k.math('MULTIPLY', pit, k.math('SUBTRACT', 1, k.math('MULTIPLY', skin, .8)))

    base = k.mix(k.math('MULTIPLY', k.step(mid, .42, .68), .55), col, k.mix(1, col, (1.45, 1.35, 1.15, 1), 'MULTIPLY'))
    base = k.mix(k.math('MULTIPLY', k.step(mid, .50, .33), .60), base, k.mix(1, base, (.50, .40, .34, 1), 'MULTIPLY'))
    base = k.mix(k.math('MULTIPLY', k.step(big, .54, .70), .35), base, c4('#a4481f'))                       # rust
    base = k.mix(k.math('MULTIPLY', k.step(noise(3.4, 5), .60, .74), .22), base, c4('#76806a'))              # faint verdigris
    base = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', rim, k.step(fine, .30, .55)), .85), base, c4('#d3a45c'))
    base = k.mix(k.math('MULTIPLY', k.math('MULTIPLY', wrinkle, folds), .28), base, c4('#3b2214'))
    base = k.mix(k.math('MULTIPLY', k.math('MAXIMUM', crack, pit), .82), base, c4('#2c170d'))
    base = k.mix(k.math('MULTIPLY', cav, .84), base, c4('#2a150c'))

    # eye: pupil, green-brown iris with a dark ring, warm white with a little red at the edges
    eye = k.attr('eye').outputs['Vector']
    sep = k.add('ShaderNodeSeparateXYZ', {0: eye})
    ang = k.math('ARCCOSINE', k.math('MULTIPLY', sep.outputs[1], -1))
    streak = k.add('ShaderNodeTexNoise', {'Vector': k.add('ShaderNodeCombineXYZ', {0: k.math('MULTIPLY', k.math('ARCTAN2', sep.outputs[2], sep.outputs[0]), 5), 1: k.math('MULTIPLY', ang, 2)}).outputs[0], 'Scale': 3.0}).outputs[0]
    iris = k.mix(k.step(streak, .35, .68), c4('#3b3524'), c4('#827a58'))
    iris = k.mix(k.step(ang, .28, .37), iris, c4('#23200f'))
    iris = k.mix(k.step(ang, .165, .14), iris, c4('#0d0a08'))
    white = k.mix(k.math('MULTIPLY', k.step(ang, .65, 1.5), .75), c4('#dccfb2'), c4('#a5735a'))
    eyecol = k.mix(k.step(ang, .365, .395), iris, white)
    base = k.mix(is_eye, base, eyecol)
    base = k.mix(is_claw, base, k.mix(k.step(noise(9, 5), .4, .65), c4('#2f2c2b'), c4('#77706a')))
    base = k.mix(is_wet, base, k.mix(k.math('MULTIPLY', k.step(mid, .4, .65), .5), col, k.mix(1, col, (.6, .5, .45, 1), 'MULTIPLY')))

    rough = k.math('ADD', k.math('MULTIPLY', mid, .30), .36)
    rough = k.math('ADD', rough, k.math('MULTIPLY', cav, .2))
    rough = k.math('SUBTRACT', rough, k.math('MULTIPLY', rim, .12))
    rough = k.math('MULTIPLY', rough, k.math('SUBTRACT', 1, k.math('ADD', k.math('MULTIPLY', is_eye, .86), k.math('ADD', k.math('MULTIPLY', is_wet, .55), k.math('MULTIPLY', is_claw, .45)))), clamp=True)

    h = k.math('ADD', k.math('MULTIPLY', mid, .34), k.math('MULTIPLY', fine, .035))
    h = k.math('SUBTRACT', h, k.math('MULTIPLY', crack, .45))
    h = k.math('SUBTRACT', h, k.math('MULTIPLY', pit, .40))
    h = k.math('SUBTRACT', h, k.math('MULTIPLY', k.math('MULTIPLY', wrinkle, folds), .10))
    h = k.math('MULTIPLY', h, plain)
    bump = k.add('ShaderNodeBump', {'Strength': 1.0, 'Distance': .065, 'Height': h})
    bsdf = k.add('ShaderNodeBsdfPrincipled', {'Base Color': base, 'Roughness': rough, 'Normal': bump.outputs[0], 'Metallic': 0.0, 'Specular IOR Level': .42})
    out = k.add('ShaderNodeOutputMaterial', {0: bsdf.outputs[0]})
    return m, dict(base=base, rough=rough, bsdf=bsdf, out=out)

def tidy_normals(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()

FS_SIDE = 0.05                               # centred on his whole length
VIEWS = {  # camera direction, centre y (or x), and the matching crop of picture 01
    'front': ((0, -20, 3.03), (90, 0, 0)),
    'side': ((20, FS_SIDE, 3.03), (90, 0, 90)),
    'back': ((0, 20, 3.03), (90, 0, 180)),
}

def studio(sc):
    w = bpy.data.worlds.new('FS_world')
    if not w.node_tree:
        w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.21, .21, .21, 1)
    bg.inputs[1].default_value = .75
    sc.world = w
    def light(name, loc, power, size, col):
        l = bpy.data.lights.new('FS_' + name, 'AREA')
        l.energy, l.size, l.color = power, size, col
        o = bpy.data.objects.new('FS_' + name, l)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 3)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        sc.collection.objects.link(o)
    light('key', (-5, -8, 11), 1350, 4, (1, .95, .86))
    light('fill', (8, -5, 4), 260, 7, (.9, .95, 1))
    light('rim', (5, 8, 9), 1100, 4, (.85, .95, 1))
    light('rim2', (-7, 6, 5), 500, 4, (1, .9, .8))
    for n, (loc, rot) in VIEWS.items():
        c = bpy.data.cameras.new('FS_' + n)
        c.type, c.ortho_scale = 'ORTHO', 7.0
        o = bpy.data.objects.new('FS_' + n, c)
        o.location, o.rotation_euler = loc, [math.radians(a) for a in rot]
        sc.collection.objects.link(o)
    c = bpy.data.cameras.new('FS_hero')
    c.lens = 70
    o = bpy.data.objects.new('FS_hero', c)
    o.location = (-6.2, -13.5, 5.0)
    o.rotation_euler = (Vector((0, 0, 3.05)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)
    c = bpy.data.cameras.new('FS_face')
    c.type, c.ortho_scale = 'ORTHO', 3.9
    o = bpy.data.objects.new('FS_face', c)
    o.location, o.rotation_euler = (0, -20, 4.55), (math.pi / 2, 0, 0)
    sc.collection.objects.link(o)
    r = sc.render
    r.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 24
    sc.view_settings.view_transform = 'Standard'
    r.image_settings.file_format = 'PNG'

def shoot(sc, cam, path, w, h):
    sc.camera = sc.objects['FS_' + cam]
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    sc.render.filepath = path
    bpy.context.view_layer.update()
    bpy.ops.render.render(write_still=True, scene=sc.name)

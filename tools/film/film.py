"""
The opening film, built in Blender from the game's own models and places.
  flatpak run --filesystem=$PWD org.blender.Blender -b --factory-startup -P $PWD/tools/film/film.py -- <shot> <still|frames> [first last]
Positions are the game's: x right, y up, z towards the viewer, in metres. Run tools/film/export.mjs first.
"""
import bpy, json, math, os, random, struct, sys
from mathutils import Matrix, Vector, Euler, Quaternion

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ART, RAW = ROOT + '/art/film/', ROOT + '/art/blender/export/'
SHOT, MODE, *REST = sys.argv[sys.argv.index('--') + 1:]
FPS, UNIT = 24, .275
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # the game's axes to Blender's
CI = C.inverted()
# Blender names the order of turns back to front compared with the game: its ZXY is the game's YXZ.
POSES = json.load(open(ART + 'poses.json')); TOGETHER = POSES.pop('together', []); HANDS = json.load(open(ROOT + '/src/scene/hands.json')) if os.path.exists(ROOT + '/src/scene/hands.json') else {}
rnd = random.Random(7)
P = lambda x, y, z: Vector((x, -z, y))
def rgb(h, a=1.0):
    h = h.lstrip('#'); f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return (*(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)), a)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.fps = FPS

# ---------- materials ----------
def surface(m, tex='', color='#ffffff', vc=False, glow=None, rough=.9, power=0, attr='Color'):
    """A matt painted surface, the way the game shades it."""
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    out, b = N('ShaderNodeOutputMaterial'), N('ShaderNodeBsdfPrincipled'); L(b.outputs[0], out.inputs[0])
    b.inputs['Roughness'].default_value = max(.35, rough); b.inputs['Specular IOR Level'].default_value = .25
    col = None
    def times(a, c):
        x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
        L(a, x.inputs[6]); (L(c, x.inputs[7]) if hasattr(c, 'node') else setattr(x.inputs[7], 'default_value', c)); return x.outputs[2]
    if tex:
        i = N('ShaderNodeTexImage'); i.image = bpy.data.images.load(ART + tex + '.png', check_existing=True); col = i.outputs[0]
    if tex and os.path.exists(ART + tex + '-h.png'):
        h = N('ShaderNodeTexImage'); h.image = bpy.data.images.load(ART + tex + '-h.png', check_existing=True); h.image.colorspace_settings.name = 'Non-Color'
        u = N('ShaderNodeBump'); u.inputs['Strength'].default_value = .55; u.inputs['Distance'].default_value = .04; L(h.outputs[0], u.inputs['Height']); L(u.outputs[0], b.inputs['Normal'])
    if vc:
        a = N('ShaderNodeVertexColor'); a.layer_name = attr; col = times(col, a.outputs[0]) if col else a.outputs[0]
    c = rgb(color); 
    if col: L(times(col, c) if color.lstrip('#') != 'ffffff' else col, b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = c
    if glow and power: b.inputs['Emission Color'].default_value = rgb(glow); b.inputs['Emission Strength'].default_value = power
    return m
def plain(name, color, **k): return surface(bpy.data.materials.new(name), color=color, **k)

def fog(color, near, far, top=1.0):
    """Air between the camera and things, mixed into every material."""
    for m in bpy.data.materials:
        if not m.use_nodes or m.get('foggy'): continue
        nt = m.node_tree; o = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
        if not o or not o.inputs[0].links: continue
        m['foggy'] = 1; was = o.inputs[0].links[0].from_socket; N, L = nt.nodes.new, nt.links.new
        d, r, x, e = N('ShaderNodeCameraData'), N('ShaderNodeMapRange'), N('ShaderNodeMixShader'), N('ShaderNodeEmission')
        r.interpolation_type = 'SMOOTHSTEP'; r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[4].default_value = near, far, top
        e.inputs[0].default_value = rgb(color); L(d.outputs['View Distance'], r.inputs[0]); L(r.outputs[0], x.inputs[0]); L(was, x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])

def sky(low, mid, high, power=1.0, fill=None, stars=False):
    w = bpy.data.worlds.new('sky'); S.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear(); N, L = nt.nodes.new, nt.links.new
    g, s, r = N('ShaderNodeTexCoord'), N('ShaderNodeSeparateXYZ'), N('ShaderNodeValToRGB')
    L(g.outputs['Generated'], s.inputs[0]); L(s.outputs[2], r.inputs[0]); e = r.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0, rgb(low), .75, rgb(high); q = e.new(.2); q.color = rgb(mid)
    col = r.outputs[0]
    # Soft streaks of cloud.
    n, mp, cr, mx = N('ShaderNodeTexNoise'), N('ShaderNodeMapping'), N('ShaderNodeValToRGB'), N('ShaderNodeMix')
    mp.inputs['Scale'].default_value = (1.3, 1.3, 7); L(g.outputs['Generated'], mp.inputs[0]); L(mp.outputs[0], n.inputs['Vector']); n.inputs['Scale'].default_value = 2.2; n.inputs['Detail'].default_value = 5
    cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = .5, .78; L(n.outputs[0], cr.inputs[0]); mx.data_type = 'RGBA'; mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = .45
    L(cr.outputs[0], mu.inputs[0]); L(mu.outputs[0], mx.inputs[0]); L(col, mx.inputs[6]); mx.inputs[7].default_value = rgb(low); col = mx.outputs[2]
    if stars:
        v, t, a = N('ShaderNodeTexVoronoi'), N('ShaderNodeMath'), N('ShaderNodeMix'); v.inputs['Scale'].default_value = 90; t.operation = 'LESS_THAN'; t.inputs[1].default_value = .045
        L(g.outputs['Generated'], v.inputs['Vector']); L(v.outputs[0], t.inputs[0]); a.data_type = 'RGBA'; L(t.outputs[0], a.inputs[0]); L(col, a.inputs[6]); a.inputs[7].default_value = (.5, .6, .62, 1); col = a.outputs[2]
    see, light, mixs, path, o = N('ShaderNodeBackground'), N('ShaderNodeBackground'), N('ShaderNodeMixShader'), N('ShaderNodeLightPath'), N('ShaderNodeOutputWorld')
    L(col, see.inputs[0]); see.inputs[1].default_value = 1
    light.inputs[0].default_value = rgb(fill or mid); light.inputs[1].default_value = power
    L(path.outputs['Is Camera Ray'], mixs.inputs[0]); L(light.outputs[0], mixs.inputs[1]); L(see.outputs[0], mixs.inputs[2]); L(mixs.outputs[0], o.inputs[0])

# ---------- lights and camera ----------
def aim(o, at): o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (at - o.location).to_track_quat('-Z', 'Y')
def light(kind, at, color, power, to=None, size=.3, name='light'):
    l = bpy.data.lights.new(name, kind); l.color = rgb(color)[:3]; l.energy = power; o = bpy.data.objects.new(name, l); S.collection.objects.link(o); o.location = P(*at)
    if kind == 'SUN': l.angle = size
    elif kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    if to: aim(o, P(*to))
    return o
def flicker(o, seed=1):
    r = random.Random(seed); base = o.data.energy
    for f in range(1, S.frame_end + 6, 3): o.data.energy = base * r.uniform(.9, 1.06); o.data.keyframe_insert('energy', frame=f)
def ease(t): return t * t * (3 - 2 * t)
def camera(keys, lens=35, focus=None, stop=4.0):
    """keys: (share of the shot, from, to). The move starts and ends gently."""
    c = bpy.data.cameras.new('cam'); o = bpy.data.objects.new('cam', c); S.collection.objects.link(o); S.camera = o; c.lens = lens; c.clip_start, c.clip_end = .02, 400
    if focus: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = stop
    last = S.frame_end; o.rotation_mode = 'QUATERNION'; old = None
    for f in range(1, last + 1):
        t = (f - 1) / max(1, last - 1); t = .35 * ease(t) + .65 * t
        i = max(k for k in range(len(keys) - 1) if keys[k][0] <= t or k == 0); a, b = keys[i], keys[i + 1]; u = min(1, (t - a[0]) / (b[0] - a[0]))
        u = ease(u) if len(keys) > 2 else u
        o.location = P(*a[1]).lerp(P(*b[1]), u); q = (P(*a[2]).lerp(P(*b[2]), u) - o.location).to_track_quat('-Z', 'Y')
        if old and old.dot(q) < 0: q.negate()
        old = q; o.rotation_quaternion = q; o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_quaternion', frame=f)
    return o

# ---------- things from the game ----------
store = {}
def load(path):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); return [o for o in bpy.data.objects if o not in before]
def matt(objs):
    """The blue of the third picture marks skin in the game, not metal."""
    for o in objs:
        for s in o.material_slots:
            m = s.material
            if not m or not m.use_nodes: continue
            for n in m.node_tree.nodes:
                if n.type == 'BSDF_PRINCIPLED':
                    for l in list(n.inputs['Metallic'].links): m.node_tree.links.remove(l)
                    n.inputs['Metallic'].default_value = 0; n.inputs['Specular IOR Level'].default_value = .3
def dequant(file, name):
    d = open(f'{ROOT}/public/models/{file}.glb', 'rb').read(); j = json.loads(d[20:20 + struct.unpack('<I', d[12:16])[0]])
    n = next(x for x in j['nodes'] if x.get('name') == name); t, s = n.get('translation', (0, 0, 0)), n.get('scale', (1, 1, 1))
    q = n.get('rotation', (0, 0, 0, 1)); return Matrix.LocRotScale(Vector(t), Quaternion((q[3], *q[:3])), Vector(s))
WHERE = {}
def sets(*names):
    for f in names:
        got = load(RAW + f + '.glb'); matt(got)
        for o in got:
            if o.type == 'MESH': store[o.name] = o; WHERE[o.name] = f; o.hide_render = True; o.location.z = -500
def prop(name, x=0, y=0, z=0, turn=0, size=1.0, tilt=(0, 0), m=None):
    o = store[name].copy(); S.collection.objects.link(o); o.hide_render = False; o.parent = None
    if m is None: m = Matrix.Translation((x, y, z)) @ Euler((tilt[0], turn, tilt[1]), 'YXZ').to_matrix().to_4x4() @ Matrix.Scale(UNIT * size, 4)
    o.matrix_world = C @ m @ CI; return o
def place(name, night=0.0):
    for o in load(ART + name + '.glb'):
        for s in o.material_slots:
            tex, col, vc, glow, rough = s.material.name.split('.')[0].split('|')[:5] if s.material.name.count('|') >= 4 else ('', 'ffffff', '0', '000000', '1')
            a = o.data.color_attributes[0].name if o.data.color_attributes else 'Color'
            if tex == 'earth' and col != 'ffffff': col = '2e2219'
            surface(s.material, tex, col, vc == '1' and bool(o.data.color_attributes), None if glow == '000000' else glow, .9, night if glow == 'ffa545' else 0, a)
    need = {f for f in ('house', 'market', 'yard', 'burial', 'kit')}; todo = json.load(open(ART + name + '.json'))
    if not store: sets('yard', 'burial', 'market')
    for p in todo:
        if p['name'] not in store or p['name'] == 'spade': continue
        e = p['m']; M = Matrix([[e[r + 4 * c] for c in range(4)] for r in range(4)]); prop(p['name'], m=M @ dequant(WHERE[p['name']], p['name']).inverted())

class Person:
    def __init__(self, name, x, z, facing=0, pose='stand', y=0, face=None, scale=1.0, lie=False, sway=1.0, beast=False):
        got = load(RAW + name + '.glb'); matt(got); self.rig = next(o for o in got if o.type == 'ARMATURE'); self.meshes = [o for o in got if o.type == 'MESH' and o.parent == self.rig]
        self.hold = bpy.data.objects.new(name + '-at', None); S.collection.objects.link(self.hold); self.rig.parent = self.hold
        self.scale = scale; self.put(x, z, facing, y, lie, scale); self.seed = rnd.random() * 9
        if beast: return
        self.rest = pose in TOGETHER; self.pose = {**POSES[pose], **(HANDS[name] if self.rest else {})}
        if face: self.face(face)
        self.live(sway)
    def put(self, x, z, facing=0, y=0, lie=False, scale=None, frame=None):
        scale = scale or self.scale
        m = Matrix.Translation((x, y, z)) @ Euler((0, facing, 0)).to_matrix().to_4x4() @ (Matrix.Rotation(-math.pi / 2, 4, 'X') if lie else Matrix()) @ Matrix.Scale(UNIT * scale, 4)
        self.hold.matrix_world = C @ m @ CI
        if frame: self.hold.keyframe_insert('location', frame=frame); self.hold.keyframe_insert('rotation_euler', frame=frame)
    def bone(self, n):
        b = self.rig.pose.bones; return b.get(n) or b.get(n[:-1] + '.' + n[-1])
    def turn(self, n, xyz, frame=None):
        b = self.bone(n)
        if not b: return
        c = C.to_3x3(); r = c @ Euler([math.radians(v) for v in xyz], 'ZXY').to_matrix() @ c.inverted(); rest = b.bone.matrix_local.to_3x3().normalized()
        b.rotation_mode = 'QUATERNION'; b.rotation_quaternion = (rest.inverted() @ r @ rest).to_quaternion()
        if frame: b.keyframe_insert('rotation_quaternion', frame=frame)
    def set(self, pose, frame=None, extra=None):
        extra = extra or {}
        for n in {**{k: 0 for k in self.names()}, **pose, **extra}:
            a, d = pose.get(n, (0, 0, 0)), extra.get(n, (0, 0, 0)); self.turn(n, [a[i] + d[i] for i in range(3)], frame)
    def names(self): return ('spine', 'chest', 'head', 'upperL', 'upperR', 'lowerL', 'lowerR', 'handL', 'handR', 'thighL', 'thighR', 'shinL', 'shinR')
    def live(self, k=1.0, every=6):
        """Breathing and small shifts of weight, as in the game."""
        for f in range(1, S.frame_end + every, every):
            t = f / FPS + self.seed; s = math.sin
            self.set(self.pose, f, {'chest': (s(t * 1.6) * 1.6 * k, 0, 0), 'spine': (0, s(t * .43) * 2 * k, s(t * .61) * 1.4 * k), 'head': (s(t * .7) * 2.5 * k, s(t * .37) * 7 * k, 0), **({} if self.rest else {'upperL': (s(t * 1.6) * 1.4 * k, 0, 0), 'upperR': (s(t * 1.6) * 1.4 * k, 0, 0)})})
    def face(self, name, v=1.0):
        for o in self.meshes:
            k = o.data.shape_keys
            if k and name in k.key_blocks: k.key_blocks[name].value = v
    def blink(self, at):
        for o in self.meshes:
            k = o.data.shape_keys
            if k and 'blink' in k.key_blocks:
                b = k.key_blocks['blink']
                for f in at:
                    for d, v in ((-3, 0), (0, 1), (3, 0)): b.value = v; b.keyframe_insert('value', frame=f + d)
    def walk(self, x0, z0, x1, z1, first=1, last=None, step=1.0):
        last = last or S.frame_end; face = math.atan2(x1 - x0, z1 - z0); far = math.hypot(x1 - x0, z1 - z0)
        for f in range(first, last + 1, 3):
            u = (f - first) / (last - first); ph = u * far * 4.4 / self.scale; s, c = math.sin(ph), math.cos(ph)
            self.put(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, face, abs(c) * .03, scale=self.scale, frame=f)
            self.set(self.pose, f, {'thighL': (s * 26, 0, 0), 'thighR': (-s * 26, 0, 0), 'shinL': (max(0, c) * 38, 0, 0), 'shinR': (max(0, -c) * 38, 0, 0), 'upperL': (-s * (1.5 if self.rest else 16), 0, 0), 'upperR': (s * (1.5 if self.rest else 16), 0, 0), 'spine': (4, s * 4, 0)})

def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata([P(*v) for v in verts], [], faces); me.update(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def box(name, at, size, mat, turn=0, bevel=.01):
    x, y, z = (v / 2 for v in size); v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    o = mesh(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], mat); o.location = P(*at); o.rotation_euler.z = turn
    bpy.context.view_layer.objects.active = o; bm = o.modifiers.new('b', 'BEVEL'); bm.width = bevel; bm.segments = 2; return o
def flame(at, power=12, size=.05, seed=1):
    m = bpy.data.materials.get('flame') or plain('flame', '#ffb84a', glow='#ff9a35', power=14)
    v, f, n, r = [], [], 10, [.0, .75, 1, .8, .45, .16, 0]
    for i, k in enumerate(r):
        for a in range(n): v.append((math.cos(a * 2 * math.pi / n) * k * size * .42, i * size * .42, math.sin(a * 2 * math.pi / n) * k * size * .42))
    f = [(i * n + a, i * n + (a + 1) % n, (i + 1) * n + (a + 1) % n, (i + 1) * n + a) for i in range(len(r) - 1) for a in range(n)]
    o = mesh('flame', v, f, m, True); o.location = P(*at); o.visible_shadow = False; q = random.Random(seed)
    for k in range(1, S.frame_end + 5, 3): o.scale = (1, 1, q.uniform(.85, 1.25)); o.rotation_euler = (q.uniform(-.1, .1), q.uniform(-.1, .1), 0); o.keyframe_insert('scale', frame=k); o.keyframe_insert('rotation_euler', frame=k)
    l = light('POINT', (at[0], at[1] + size * 1.6, at[2]), '#ffae5c', power, size=.05); flicker(l, seed); return o
def dust(n, area, at, color='#fff0c0', size=.012, power=1.2, drift=(.12, .05, 0)):
    m = plain('dust', color, glow=color, power=power); v = [(0, 1, 0), (1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1), (0, -1, 0)]; fc = [(0, 2, 1), (0, 1, 4), (0, 4, 3), (0, 3, 2), (5, 1, 2), (5, 4, 1), (5, 3, 4), (5, 2, 3)]
    base = mesh('mote', [[k * size for k in q] for q in v], fc, m); base.location = (0, 0, -500)
    for _ in range(n):
        o = base.copy(); S.collection.objects.link(o); p = Vector([at[i] + (rnd.random() - .5) * area[i] for i in range(3)]); T = S.frame_end / FPS
        o.location = P(*p); o.keyframe_insert('location', frame=1); o.location = P(*(p + Vector(drift) * T * rnd.uniform(.4, 1.5))); o.keyframe_insert('location', frame=S.frame_end)
def birds(n, at, spread=8, far=7):
    m = plain('bird', '#2e2a2a')
    for _ in range(n):
        o = mesh('bird', [(0, 0, 0), (-.5, .14, .1), (-.42, .1, .3), (.5, .14, .1), (.42, .1, .3), (0, 0, .28), (0, 0, -.2)], [(0, 1, 2, 5), (0, 5, 4, 3), (6, 0, 5)], m); p = Vector([at[0] + rnd.uniform(-1, 1) * spread, at[1] + rnd.uniform(-1, 1) * 1.6, at[2] + rnd.uniform(-1, 1) * 3])
        o.scale = (.7,) * 3; o.location = P(*p); o.keyframe_insert('location', frame=1); o.location = P(p.x + far, p.y + rnd.uniform(-.5, .8), p.z); o.keyframe_insert('location', frame=S.frame_end)
        for f in range(1, S.frame_end, 5): o.scale.z = rnd.choice((.5, 1.4)) * .7; o.keyframe_insert('scale', frame=f)
def steady():
    for a in bpy.data.actions:
        try: curves = [c for l in a.layers for s in l.strips for b in s.channelbags for c in b.fcurves]
        except AttributeError: curves = a.fcurves
        for c in curves:
            if c.data_path == 'location' and len(c.keyframe_points) == 2:
                for k in c.keyframe_points: k.interpolation = 'LINEAR'

# ---------- the shots ----------
exec(open(ROOT + '/tools/film/shots.py').read())

secs, make = SHOTS[SHOT]
S.frame_start, S.frame_end = 1, round(secs * FPS)
make(); steady()
R = S.render; R.engine = 'BLENDER_EEVEE'; R.resolution_x, R.resolution_y, R.resolution_percentage = 1280, 720, 100
S.eevee.taa_render_samples = 16; S.eevee.use_shadows = True
S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = globals().get('EXPOSURE', 0)
R.image_settings.file_format = 'JPEG'; R.image_settings.quality = 95; R.use_persistent_data = True
os.makedirs(ART + 'frames/' + SHOT, exist_ok=True)
if MODE == 'still':
    R.resolution_percentage = 60
    for k in (REST or ['.05', '.95']):
        S.frame_set(max(1, round(float(k) * S.frame_end))); R.filepath = f'{ART}still-{SHOT}-{k}.jpg'; bpy.ops.render.render(write_still=True)
else:
    a, b = (int(REST[0]), int(REST[1])) if len(REST) > 1 else (1, S.frame_end)
    for f in range(a, min(b, S.frame_end) + 1):
        R.filepath = f'{ART}frames/{SHOT}/{f:04d}.jpg'
        if os.path.exists(R.filepath): continue
        S.frame_set(f); bpy.ops.render.render(write_still=True)
print('## done', SHOT)

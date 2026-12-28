# The nine shots, read by film.py. Lengths follow the narrator: see tools/film/cut.py.
DOG, RAT = .6, .55   # as in src/scene/Beast.ts
DAY = dict(low='#f1dcae', mid='#a9c4b6', high='#5f93a8'); DUSK = dict(low='#e8a45c', mid='#b98a62', high='#5a5f6c'); NIGHT = dict(low='#1f5a60', mid='#123f4c', high='#0a2433')

def village():
    """High summer: the camera comes down over the hedge towards the green."""
    global EXPOSURE
    EXPOSURE = .1; place('village'); sets('house'); sky(**DAY, power=.75, fill='#c9dcd8'); light('SUN', (0, 9, 0), '#ffdfa6', 4.2, size=.02).rotation_euler = Euler((math.radians(52), 0, math.radians(52)))
    wat = Person('spinner', 1.0, -.6, .5, 'talk', face='smug'); Person('smith', 2.0, .1, -2.2, 'stand'); Person('oldwoman', -2.7, -3.2, 1.0, 'hold')
    a = Person('shepherd', 0, 0, 0, 'stand'); a.walk(-4.6, -1.2, -1.0, -3.6)
    b = Person('alewife', 0, 0, 0, 'hold'); b.walk(4.9, -4.4, 2.9, -5.8)
    d = Person('dog', -1.5, -.4, .9, beast=True, scale=DOG); prop('barrel', 4.6, 0, -1.8); prop('sack', 5.3, 0, -1.3, .5); prop('cart', -5.4, 0, .6, 2.2); prop('basket_big', 1.5, 0, -1.2) if 'basket_big' in store else None
    birds(11, (-8, 9, -16)); dust(26, (12, 3, 8), (0, 1.6, 1), power=1.0); fog('#dfe0c0', 14, 85, .85)
    camera([(0, (-5.5, 6.6, 13.5), (0, 2.6, -8)), (1, (-1.2, 1.75, 6.0), (.7, 1.45, -6))], 30)

def coast():
    import re
    d = json.load(open(ROOT + '/src/scene/coast.json')); out = []
    for part in d['path'].split('M')[1:]:
        pts = [tuple(map(float, q.split())) for q in re.split('[LZ]', part) if len(q.split()) == 2]
        if len(pts) > 3: out.append(pts)
    return out
def chart():
    """A relief map on a table by candlelight. The sickness spreads from port to port along the real route."""
    global EXPOSURE
    EXPOSURE = .1; sets('house', 'burial'); k = .004; pl = json.load(open(ART + 'places.json')); H = pl['height']
    to = lambda q, y=0: (q[0] * k - 1.55, y, q[1] * k - H * k * .5)
    sky('#14100c', '#1a130e', '#0c0a0a', power=.10, fill='#5a6a7a')
    wood = surface(bpy.data.materials.new('table'), 'oak', '#8a6a50'); t = box('table', (0, -.12, 0), (9, .1, 7), wood)
    uv = t.data.uv_layers.new(name='uv'); [setattr(uv.data[l.index], 'uv', (t.data.vertices[l.vertex_index].co.x * .45, t.data.vertices[l.vertex_index].co.y * .45)) for l in t.data.loops]
    sea = plain('sea', '#6e7f78'); nt = sea.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 9; n.inputs['Detail'].default_value = 8; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = rgb('#4d6a68'), rgb('#8b9a86'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .3, .75
    g = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(g.outputs['Position'], n.inputs['Vector']); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    w = 1000 * k; box('sheet', (w / 2 - 1.55, -.055, 0), (w, .03, H * k), sea, bevel=.012)
    # The land: a parchment colour that darkens to a sick red as the stain reaches it.
    land = plain('land', '#cdb283'); nt = land.node_tree; N, L = nt.nodes.new, nt.links.new; b = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED'); g = N('ShaderNodeNewGeometry'); near = None
    n1 = N('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 7; n1.inputs['Detail'].default_value = 9; L(g.outputs['Position'], n1.inputs['Vector'])
    when = {'steppe': (-1.5, .5, 1.5), 'sicily': (1.0, .26, .95), 'marseille': (2.5, .20, .75), 'gascony': (3.9, .15, .50), 'dorset': (6.6, .1, .20)}
    at = {s['id']: to(s['at']) for s in pl['stops']}
    for name, (t0, _, big) in when.items():
        dist, sub, v = N('ShaderNodeVectorMath'), N('ShaderNodeMath'), N('ShaderNodeValue'); dist.operation = 'DISTANCE'; L(g.outputs['Position'], dist.inputs[0]); dist.inputs[1].default_value = P(*at[name]); sub.operation = 'SUBTRACT'
        o = v.outputs[0]; T = S.frame_end / FPS
        o.default_value = -.1; o.keyframe_insert('default_value', frame=max(1, round(t0 * FPS))) if t0 > 0 else None
        o.default_value = big * (.55 if t0 < 0 else 0) ; 
        if t0 < 0: o.keyframe_insert('default_value', frame=1)
        o.default_value = big; o.keyframe_insert('default_value', frame=round((min(T, t0 + 5.5)) * FPS))
        L(dist.outputs['Value'], sub.inputs[0]); L(o, sub.inputs[1])
        if near: m = N('ShaderNodeMath'); m.operation = 'SMOOTH_MIN'; m.inputs[2].default_value = .08; L(near, m.inputs[0]); L(sub.outputs[0], m.inputs[1]); near = m.outputs[0]
        else: near = sub.outputs[0]
    add, ramp, mix = N('ShaderNodeMath'), N('ShaderNodeMapRange'), N('ShaderNodeMix'); ns = N('ShaderNodeMath'); ns.operation = 'MULTIPLY_ADD'; ns.inputs[1].default_value = .5; ns.inputs[2].default_value = -.25; L(n1.outputs[0], ns.inputs[0]); L(near, add.inputs[0]); L(ns.outputs[0], add.inputs[1])
    ramp.inputs[1].default_value, ramp.inputs[2].default_value, ramp.inputs[3].default_value, ramp.inputs[4].default_value = -.05, .04, 1, 0; L(add.outputs[0], ramp.inputs[0])
    tone = N('ShaderNodeValToRGB'); tone.color_ramp.elements[0].color, tone.color_ramp.elements[1].color = rgb('#a98a5c'), rgb('#e2cda0'); tone.color_ramp.elements[0].position, tone.color_ramp.elements[1].position = .3, .7; L(n1.outputs[0], tone.inputs[0])
    mix.data_type = 'RGBA'; L(ramp.outputs[0], mix.inputs[0]); L(tone.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = rgb('#5e1410'); L(mix.outputs[2], b.inputs['Base Color'])
    from mathutils.geometry import delaunay_2d_cdt
    import bmesh
    W0, W1, Z0, Z1 = 3, 997, 3, H - 3; pts2, edges = [], []
    def clip(q, ax, v, keep):
        out = []
        for a, c in zip(q, q[1:] + q[:1]):
            ia, ic = (a[ax] - v) * keep >= 0, (c[ax] - v) * keep >= 0
            if ia: out.append(a)
            if ia != ic: u = (v - a[ax]) / (c[ax] - a[ax]); out.append((a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u))
        return out
    for pts in coast():
        q = pts
        for ax, v, keep in ((0, W0, 1), (0, W1, -1), (1, Z0, 1), (1, Z1, -1)): q = clip(q, ax, v, keep) if q else q
        q = [a for i, a in enumerate(q) if math.dist(a, q[i - 1]) > .01]
        if len(q) < 4: continue
        area = abs(sum(q[i - 1][0] * q[i][1] - q[i][0] * q[i - 1][1] for i in range(len(q)))) / 2
        if area < 12: continue
        n0 = len(pts2); pts2 += [Vector((to(a)[0], -to(a)[2])) for a in q]; edges += [(n0 + i, n0 + (i + 1) % len(q)) for i in range(len(q))]
    vs, _, fs, *_ = delaunay_2d_cdt(pts2, edges, [], 2, 1e-5); me = bpy.data.meshes.new('land'); me.from_pydata([(v.x, v.y, -.04) for v in vs], [], fs); bm = bmesh.new(); bm.from_mesh(me)
    up = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); [setattr(v.co, 'z', .012) for v in up['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bm.to_mesh(me)
    o = bpy.data.objects.new('land', me); S.collection.objects.link(o); me.materials.append(land)
    # The voyage: a thread drawn across the sea with a small ship at its end.
    red = plain('thread', '#7a1712'); path = [to(q, .0) for lane in pl['lanes'][1:] for q in lane]; tc = bpy.data.curves.new('way', 'CURVE'); tc.dimensions = '3D'; tc.bevel_depth = .006; tc.use_fill_caps = True; sp = tc.splines.new('POLY'); 
    fine = []
    for a, q in zip(path, path[1:]):
        for i in range(8): fine.append(tuple(a[j] + (q[j] - a[j]) * i / 8 for j in range(3)))
    fine.append(path[-1]); sp.points.add(len(fine) - 1)
    for i, a in enumerate(fine): sp.points[i].co = (*P(a[0], -.028, a[2]), 1)
    tc.materials.append(red); wo = bpy.data.objects.new('way', tc); S.collection.objects.link(wo)
    ship = cog(.017, simple=True); tot = [0]
    for a, q in zip(fine, fine[1:]): tot.append(tot[-1] + math.dist(a, q))
    stop = [i * 8 for i in (0, 9, 15, 26, 32)]; clock = [0, 1.2, 2.6, 4.6, 6.7]
    for f in range(1, S.frame_end + 1, 2):
        t = f / FPS; i = max(k2 for k2 in range(5) if clock[k2] <= t); 
        if i == 4: s = tot[stop[4]] if stop[4] < len(tot) else tot[-1]
        else: a, q = tot[min(stop[i], len(tot) - 1)], tot[min(stop[i + 1], len(tot) - 1)]; s = a + (q - a) * ease((t - clock[i]) / (clock[i + 1] - clock[i]))
        j = max(1, next((n for n, v in enumerate(tot) if v >= s), len(tot) - 1)); u = (s - tot[j - 1]) / max(1e-6, tot[j] - tot[j - 1]); p = [fine[j - 1][n] + (fine[j][n] - fine[j - 1][n]) * u for n in range(3)]
        ship.location = P(p[0], -.03, p[2]); h = Vector(fine[min(j + 4, len(fine) - 1)]) - Vector(fine[max(0, j - 4)]); ship.rotation_euler = (0, 0, math.atan2(h.x, h.z)); ship.keyframe_insert('location', frame=f); ship.keyframe_insert('rotation_euler', frame=f)
        tc.bevel_factor_end = max(.001, (j - 1 + u) / (len(fine) - 1)); tc.keyframe_insert('bevel_factor_end', frame=f)
    e = rot = ship.rotation_euler
    prop('candle', -1.15, -.04, .75, 0, 1.2); flame((-1.15, .33, .75), 9, .05, 3); prop('candle', 1.7, -.04, -.85, 1, 1.1); flame((1.7, .30, -.85), 7, .05, 5)
    light('AREA', (-1.5, 3, 1.5), '#ffd9a0', 120, (0, 0, 0), 2); light('AREA', (2.5, 2.2, -2.5), '#7fb0c0', 60, (0, 0, 0), 2)
    dor, sic = at['dorset'], at['sicily']
    camera([(0, (sic[0] + .5, 1.25, sic[2] + 1.15), (sic[0] + .1, 0, sic[2] - .1)), (.45, (-.35, 1.35, 1.1), (-.45, 0, -.05)), (1, (dor[0] + .12, .62, dor[2] + .72), (dor[0] + .06, 0, dor[2] - .02))], 35, 1.3, 5.6)

def cog(size=1.0, simple=False):
    """A round-bellied trading ship of the 1300s: one mast, one square sail, a castle at the stern."""
    top = bpy.data.objects.new('cog', None); S.collection.objects.link(top); made = []
    old = set(bpy.data.objects); oak = bpy.data.materials.get('hull') or plain('hull', '#4a3020'); rail = bpy.data.materials.get('rail') or plain('rail', '#6a4629'); sail = bpy.data.materials.get('sail') or plain('sail', '#e6cfa0', glow='#c98f55', power=.12); rope = bpy.data.materials.get('rope') or plain('rope', '#2f2419')
    L, n, m = 9.0, 40, 9; v, f = [], []; side = lambda u: (1 - abs(2 * u - 1) ** 2.6) ** .75
    for i in range(n + 1):
        u = i / n; z = (u - .5) * L * (1 + .06); w = 1.75 * side(u) + .06; deck = 1.35 + 1.5 * abs(2 * u - 1) ** 2.4 * (1.0 if u > .5 else 1.15); keel = -.75 + 1.7 * abs(2 * u - 1) ** 5
        for j in range(m + 1):
            q = j / m; a = q ** .62; lap = .035 * (j % 2)
            for s in (1, -1): v.append((s * (w * a + lap * (q > .05)), keel + (deck - keel) * q ** 1.25, z))
    I = lambda i, j, s: (i * (m + 1) + j) * 2 + s
    for i in range(n):
        for j in range(m): f += [(I(i, j, 0), I(i + 1, j, 0), I(i + 1, j + 1, 0), I(i, j + 1, 0)), (I(i, j, 1), I(i, j + 1, 1), I(i + 1, j + 1, 1), I(i + 1, j, 1))]
    h = mesh('hull', v, f, oak); so = h.modifiers.new('s', 'SOLIDIFY'); so.thickness = .1
    dv = [(s * (1.62 * side(i / n) + .03), 1.02 + .5 * abs(2 * i / n - 1) ** 2.4, (i / n - .5) * L) for i in range(n + 1) for s in (1, -1)]; mesh('deck', dv, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], rail)
    def pole(a, b, r, mat):
        c = bpy.data.curves.new('pole', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.use_fill_caps = True; s = c.splines.new('POLY'); s.points.add(1); s.points[0].co = (*P(*a), 1); s.points[1].co = (*P(*b), 1); c.materials.append(mat); o = bpy.data.objects.new('pole', c); S.collection.objects.link(o)
    pole((0, .4, .2), (0, 9.2, .2), .13, rail); pole((-2.9, 7.9, .35), (2.9, 7.9, .35), .08, rail)
    # The stern castle, and a crow's nest.
    box('castle', (0, 3.1, -3.7), (2.0, .12, 1.9), rail); box('wall', (0, 2.55, -4.2), (1.5, 1.2, .08), rail)
    for x in (-.95, .95):
        for z in (-4.35, -3.7, -2.85): pole((x * (.62 if z < -4 else .95), 1.6, z), (x, 3.75, z), .06, rail)
        pole((x, 3.75, -4.6), (x, 3.75, -2.8), .05, rail)
    for z in (-4.6, -2.8): pole((-.95, 3.75, z), (.95, 3.75, z), .05, rail)
    box('nest', (0, 8.7, .2), (.75, .5, .75), rail); pole((0, 2.4, 4.3), (0, 3.9, 6.6), .08, rail)
    sv, sf, a, b = [], [], 14, 12
    for i in range(b + 1):
        for j in range(a + 1): x, y = j / a * 2 - 1, i / b; belly = math.sin(y * math.pi * .85 + .25) * (1 - x * x * .8) * 1.05; sv.append((x * (2.75 - .25 * math.sin(y * math.pi)), 7.8 - y * 4.9 + .25 * x * x * y, .42 + belly))
    for i in range(b):
        for j in range(a): q = i * (a + 1) + j; sf.append((q, q + 1, q + a + 2, q + a + 1))
    mesh('sail', sv, sf, sail, True)
    for s in (1, -1):
        for z in (-1.8, -.6, .9, 2.1): pole((s * 1.65, 1.5, z), (0, 8.4, .2), .022, rope)
    pole((0, 9, .2), (0, 3.8, 6.4), .02, rope); pole((0, 9, .2), (0, 3.7, -4.5), .02, rope)
    for o in set(bpy.data.objects) - old: o.parent = top
    top.scale = (size,) * 3; return top
def ocean(color, spread=3, height=.5, chop=1.0, size=60):
    me = bpy.data.meshes.new('ocean'); o = bpy.data.objects.new('ocean', me); S.collection.objects.link(o); me.from_pydata([(0, 0, 0), (1, 0, 0), (0, 1, 0)], [], [(0, 1, 2)]); m = o.modifiers.new('o', 'OCEAN')
    m.geometry_mode = 'GENERATE'; m.repeat_x = m.repeat_y = spread; m.resolution = m.viewport_resolution = 11; m.spatial_size = size; m.size = 1; m.wave_scale = height; m.choppiness = chop; m.wind_velocity = 9; m.random_seed = 3; m.time = 0; m.keyframe_insert('time', frame=1); m.time = S.frame_end / FPS * .9; m.keyframe_insert('time', frame=S.frame_end)
    mat = plain('water', color); b = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Roughness'].default_value = .17; b.inputs['Specular IOR Level'].default_value = .6; me.materials.append(mat); o.location = P(-size * spread / 2 + 0, 0, size * spread / 2); 
    return o
def harbour():
    """A ship comes in at dusk below the chalk cliffs of Dorset."""
    global EXPOSURE
    EXPOSURE = .1; sky('#f0b26a', '#c48f6a', '#4d6274', power=.55, fill='#8fa6b0'); ocean('#0f3038')
    light('SUN', (0, 9, 0), '#ffb469', 3.6, size=.03).rotation_euler = Euler((math.radians(76), 0, math.radians(140)))
    chalk, turf = plain('chalk', '#cfc3a4'), plain('turf', '#4c5730'); from mathutils import noise
    n, m = 110, 22; v = []; line = lambda x: -46 - 9 * math.sin(x * .05 + .6) + 4 * noise.noise(Vector((x * .12, 3, 0)))
    for i in range(n + 1):
        x = -80 + i * 1.5
        for j in range(m + 1):
            q = j / m; top = (6.5 + 4.5 * noise.noise(Vector((x * .045, 0, 0))) + 2 * noise.noise(Vector((x * .2, 1, 0)))) * (1 - .82 * math.exp(-((x - 17) / 15) ** 2)); y = -1 + (top + 1) * min(1, q * 2.2) if q < .46 else top + (q - .46) * 9
            v.append((x + .8 * noise.noise(Vector((x, y * .5, 0))), y, line(x) - q * 1.6 - max(0, q - .46) * 60 + 1.0 * noise.noise(Vector((x * .5, y * .4, 2)))))
    o = mesh('cliffs', v, [(i * (m + 1) + j, (i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1) for i in range(n) for j in range(m)], chalk, True); o.data.materials.append(turf)
    for p in o.data.polygons: p.material_index = 1 if p.index % m >= m * .46 else 0
    # The port: a huddle of roofs with a few lit windows.
    wall, roof, lit = plain('wall', '#8f7f66'), plain('roof', '#5d4a34'), plain('lit', '#ffb050', glow='#ff9d3c', power=5); r = random.Random(5)
    for i in range(17):
        x, z = 17 + r.uniform(-11, 11), -46 - r.uniform(0, 9); y = .6 + max(0, -46 - z) * .22; w, h, d = r.uniform(2.4, 3.6), r.uniform(1.6, 2.2), r.uniform(2.6, 3.4); a = r.uniform(-.3, .3); box('house', (x, y + h / 2, z), (w, h, d), wall, a)
        q = mesh('roof', [(-w * .58, 0, -d * .6), (w * .58, 0, -d * .6), (w * .58, 0, d * .6), (-w * .58, 0, d * .6), (-w * .5, 1.7, 0), (w * .5, 1.7, 0)], [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5)], roof); q.location = P(x, y + h, z); q.rotation_euler.z = a
        if i % 2: box('lit', (x + .2, y + h * .5, z + d / 2 + .06), (.4, .5, .06), lit, a, .005)
    box('quay', (14, .3, -41), (20, 1.3, 2.4), plain('quay', '#5b5245'))
    s = cog(1.0); s.rotation_mode = 'XYZ'; T = S.frame_end
    for f in range(1, T + 6, 4):
        t = f / FPS; s.location = P(-6.5 + t * .75, .12 + .16 * math.sin(t * 1.3), -10 - t * 1.55); s.rotation_euler = (math.radians(1.8 * math.sin(t * 1.1 + 1)), math.radians(2.6 * math.sin(t * .9)), math.pi - .42); s.keyframe_insert('location', frame=f); s.keyframe_insert('rotation_euler', frame=f)
    birds(8, (-2, 7, -14), 7, 6); fog('#dba672', 30, 150, .8)
    camera([(0, (-1.5, 2.6, 6.5), (-3.5, 3.2, -12)), (1, (1.0, 3.6, 3.0), (3.5, 3.0, -22))], 32)

def dread():
    """The same green, later that year. The well is deserted and people keep apart."""
    global EXPOSURE
    EXPOSURE = .15; place('village', 1.5); sky('#8f9a8c', '#66787a', '#3b4d57', power=.75, fill='#8fa9ac'); light('SUN', (0, 9, 0), '#c9c0a0', 1.1, size=.12).rotation_euler = Euler((math.radians(48), 0, math.radians(35)))
    a = Person('priest', 0, 0, 0, 'hold', face='sad'); a.walk(.4, -5.2, 1.1, -2.2); l = prop('lantern', 0, 0, 0, 0, .8)
    Person('baker', -2.9, -1.7, .9, 'cower', face='fear'); Person('oldwoman', 4.0, -3.4, -1.0, 'cough', face='cough')
    prop('cart', -5.4, 0, .4, 2.6); prop('barrel', 4.9, .35, -1.2, 0, 1, (1.57, .4))
    bpy.data.objects.remove(l); fog('#8f9c94', 5, 42, .95)
    camera([(0, (.2, 1.35, 4.4), (.5, 1.25, -5)), (1, (.6, 1.3, 2.7), (.8, 1.2, -5))], 32)

def sickroom():
    """A bedside by candlelight."""
    global EXPOSURE
    EXPOSURE = .6; sets('house', 'kit'); sky('#0c1418', '#0c1418', '#0c1418', power=.5, fill='#4f7f8c')
    pl, oak, fl = surface(bpy.data.materials.new('plaster'), 'plaster', '#c4ae8c'), surface(bpy.data.materials.new('beam'), 'oak', '#8a6a50'), surface(bpy.data.materials.new('floor'), 'earth', '#a08a70')
    def wall(at, size, mat, k=.45):
        o = box('wall', at, size, mat, bevel=.005); uv = o.data.uv_layers.new(name='uv'); big = sorted(range(3), key=lambda i: -[size[0], size[2], size[1]][i])[:2]
        for l in o.data.loops: c = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (c[big[0]] * k, c[big[1]] * k)
    wall((0, 1.5, -2.6), (8, 3, .1), pl); wall((-2.5, 1.5, 0), (.1, 3, 6), pl); wall((0, -.05, 0), (8, .1, 6), fl)
    for x in (-2.4, -1.0, .5, 2.0): wall((x, 1.5, -2.53), (.17, 3, .14), oak)
    wall((0, 1.25, -2.52), (8, .14, .12), oak); wall((0, 2.6, -1.6), (8, .2, .2), oak)
    for z in (-1.3, .3): wall((-2.43, 1.5, z), (.14, 3, .17), oak)
    top = 1.86 * UNIT; prop('bed', -1.05, 0, -1.05); prop('pillow', -1.05, top - .03, -1.82)
    ill = Person('agnes', -1.05, -.62, 0, 'lie', y=top + .1, face='sad', lie=True, sway=.8); ill.blink([20, 60, 62, 110, 150, 190])
    wool = surface(bpy.data.materials.new('fleece'), 'wool', '#9a8a70'); v, n, m = [], 20, 16
    for i in range(n + 1):
        for k in range(m + 1):
            u, q = i / n * 2 - 1, k / m; w = abs(u); x = u * .62 if w < .85 else math.copysign(.527 + (w - .85) * .3, u); y = top + .33 - .16 * u * u * (1 if w < .85 else 1.2) - max(0, w - .85) * 2.0 + .012 * math.sin(u * 9 + q * 7); v.append((-1.05 + x, y, -1.22 + q * 1.35))
    b = mesh('fleece', v, [(i * (m + 1) + k, i * (m + 1) + k + 1, (i + 1) * (m + 1) + k + 1, (i + 1) * (m + 1) + k) for i in range(n) for k in range(m)], wool, True); uv = b.data.uv_layers.new(name='uv')
    for l in b.data.loops: c = b.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.x * 1.2, c.y * 1.2)
    Person('wisewoman', -.02, -1.55, -1.35, 'lean', face='sad'); Person('walter', .35, -.45, -1.75, 'hatOff', face='sad')
    prop('stool', -1.95, 0, -1.75, .4); prop('candle', -1.95, .47, -1.75, 0, .9); flame((-1.95, .73, -1.75), 26, .045, 2)
    prop('table', 1.55, 0, -1.9, 0, .8); prop('jug', 1.7, .6, -1.9, .6, .7); prop('candle', 1.25, .6, -1.85, 0, .9); flame((1.25, .86, -1.85), 22, .045, 7); prop('bucket', .1, 0, .15)
    light('AREA', (-2.2, 2.4, 2.4), '#6fb0c0', 70, (-.9, .7, -1.2), 1.4); light('AREA', (1.4, 1.9, 1.6), '#ffb870', 45, (-.7, .8, -1.2), 1.0); dust(16, (3, 1.6, 1.6), (-.4, 1.4, -.8), '#ffcf90', .005, 1.0, (.03, .04, 0))
    camera([(0, (.15, 1.85, 2.35), (-.6, .85, -1.2)), (1, (-.35, 1.55, 1.25), (-.8, .82, -1.4))], 32)

def graves():
    """The field beside the churchyard at sunset."""
    global EXPOSURE
    EXPOSURE = .3; place('pit'); sky(**DUSK, power=.62, fill='#a09a90'); light('SUN', (0, 9, 0), '#ffb066', 3.0, size=.03).rotation_euler = Euler((math.radians(77), 0, math.radians(-158)))
    r = random.Random(3)
    for i in range(16): prop('graveCross', -5.4 + (i % 8) * 1.5 + r.uniform(-.2, .2), 0, -3.0 - (i // 8) * 1.3 + r.uniform(-.2, .2), r.uniform(-.25, .25), r.uniform(.85, 1.1), (r.uniform(-.06, .06), r.uniform(-.1, .1)))
    for x, z in ((-3.4, 2.7), (-1.9, 3.1), (2.9, 2.6)): prop('graveCross', x, 0, z, r.uniform(-.2, .2), .95, (0, r.uniform(-.07, .07)))
    Person('apprentice', -.2, -1.6, .25, 'hatOff', face='sad'); Person('oldman', 1.25, -1.7, -.3, 'hatOff', face='sad'); Person('priest', .55, -2.2, 0, 'pray', face='sad')
    prop('spade', -1.25, -.12, -1.2, .4, .85, (-.16, .1)); prop('shroud', 0, -.62, 0, 0, .95); prop('lantern', 1.25, 0, 1.3, .3, .8); flame((1.25, .22, 1.3), 5, .035, 4)
    dust(24, (12, 1.6, 8), (0, .8, 0), '#ffcf90', .01, .7); birds(7, (-9, 8, -18), 6, 8); fog('#cf9a62', 9, 62, .85)
    camera([(0, (-1.7, .95, 6.6), (0, 1.0, -2.5)), (1, (.4, 2.5, 5.6), (.1, .75, -2.6))], 30)

def corn():
    """More corn than two people can cut."""
    global EXPOSURE
    EXPOSURE = .1; place('corn'); sky('#f3dca4', '#c3c7a4', '#7ba3a8', power=.7, fill='#d9d9c0'); light('SUN', (0, 9, 0), '#ffd894', 4.0, size=.02).rotation_euler = Euler((math.radians(60), 0, math.radians(-50)))
    a = Person('reaper', -.9, .75, 2.7, 'stoop'); Person('fieldwoman', 1.5, .9, 3.6, 'stand', face='sad')
    a.rig.animation_data_clear()   # or the breathing would fight with this
    for f in range(1, S.frame_end + 6, 4): s = math.sin(f / FPS * 3.2); a.set(a.pose, f, {'spine': (4 * s, 14 * s, 0), 'upperR': (0, 26 * s, 0), 'lowerR': (-8 * s, 0, 0)})
    birds(9, (-7, 9, -20), 7, 9); dust(24, (10, 2.5, 6), (0, 1.2, 0), '#ffe6ac', .009, 1.0); fog('#e9d3a0', 14, 80, .9)
    camera([(0, (-.3, 1.5, 4.9), (.1, 1.1, -3)), (1, (.2, 5.4, 8.6), (0, .6, -5))], 30)

def bargain():
    """The survivors stand and ask. The lord has his roll of old wages."""
    global EXPOSURE
    EXPOSURE = .1; place('corn'); sky('#f3dca4', '#c3c7a4', '#7ba3a8', power=.75, fill='#d9d9c0'); light('SUN', (0, 9, 0), '#ffd894', 3.8, size=.02).rotation_euler = Euler((math.radians(56), 0, math.radians(-38)))
    l = Person('lord', 1.15, 1.75, -1.25, 'hold', face='disgust'); a = Person('reaper', -.55, 1.55, 1.2, 'talk'); b = Person('fieldwoman', -1.35, 1.2, 1.05, 'hatOff'); c = Person('apprentice', -1.75, 1.95, 1.3, 'stand')
    a.rig.animation_data_clear()   # or the breathing would fight with this
    for f in range(1, S.frame_end + 6, 5): s = math.sin(f / FPS * 3.0); a.set(a.pose, f, {'lowerR': (14 * s, 8 * s, 0), 'upperR': (-6 * s, 0, 0), 'head': (3 * s, 0, 0), 'spine': (2 * s, 0, 0)})
    for f in range(1, S.frame_end + 4, 4): a.face('talk', max(0, math.sin(f * 1.7)) * .7); [k.keyframe_insert('value', frame=f) for o in a.meshes if o.data.shape_keys for k in [o.data.shape_keys.key_blocks.get('talk')] if k]
    prop('sheaf', 2.3, 0, .8, .4); prop('sheaf', -2.7, 0, .7, 1.4); birds(6, (-7, 9, -20), 7, 9); fog('#e9d3a0', 12, 75, .9)
    camera([(0, (-.55, 1.5, 5.6), (-.15, 1.1, 1.3)), (1, (.15, 1.4, 4.7), (-.05, 1.1, 1.3))], 35, 3.9, 5.6)

def night():
    """One village, one lit window, and something small crossing the lane."""
    global EXPOSURE
    EXPOSURE = .35; place('village', 7); sky(**NIGHT, power=.5, fill='#3f8f98', stars=True); light('SUN', (0, 9, 0), '#8fd0d6', 1.0, size=.03).rotation_euler = Euler((math.radians(58), 0, math.radians(38)))
    prop('barrel', 2.6, 0, .9, 0); prop('sack', 3.35, 0, 1.15, .6); prop('cart', -4.6, 0, -.6, 2.3)
    for x, z in ((-7.0, -2.6), (7.6, -3.2)): light('POINT', (x, 1.4, z), '#ff9d45', 26, size=.3)
    r = Person('rat', 0, 0, beast=True, scale=RAT); a, b, t0, t1 = (3.0, 2.9), (-3.6, 1.5), 34, 118
    for f in range(1, S.frame_end + 1, 2):
        u = min(1, max(0, (f - t0) / (t1 - t0))); u = u + .035 * math.sin(u * math.pi * 6); r.put(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, math.atan2(b[0] - a[0], b[1] - a[1]), abs(math.sin(f * .75)) * .035 * (0 < u < 1), frame=f)
    dust(14, (9, 1.6, 6), (0, 1.0, 0), '#bfe6d8', .008, .7, (.05, .03, 0)); fog('#1b4d56', 10, 60, .9)
    camera([(0, (.5, .62, 6.4), (.2, 1.5, -6)), (1, (.1, .8, 4.6), (0, 2.6, -8))], 28)

SHOTS = {'1-village': (8.6, village), '2-chart': (10.1, chart), '3-harbour': (8.5, harbour), '4-dread': (4.4, dread), '5-sickroom': (9.6, sickroom), '6-graves': (9.2, graves), '7-corn': (5.4, corn), '8-bargain': (6.7, bargain), '9-night': (10.2, night)}

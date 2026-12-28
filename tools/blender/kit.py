"""Paint, bake, preview and export for everybody except the flea. Used by CAST.py, one character or prop set at a time."""
import hashlib, inspect, math, os
import bpy, bmesh
import numpy as np
from mathutils import Vector
import flea as F, flea_stage as st, flea_bake as fb

OUT = fb.OUT
c4 = st.c4

def material(name, fn):
    stamp = hashlib.md5(inspect.getsource(fn).encode()).hexdigest()
    old = bpy.data.materials.get(name)
    if old and old.get('stamp') == stamp:
        return old
    if old:
        old.name = name + '_old'
    m = bpy.data.materials.new(name)
    m['stamp'] = stamp
    if not m.node_tree:
        m.use_nodes = True
    fn(st.Nodes(m))
    return m

def folk_paint(k):
    """0 cloth, 1 eye, 2 wet, 3 leather, 4 skin, 5 hair, 6 metal, 7 wood, 8 stone or clay, 9 bread or food."""
    rest, col = k.attr('rest').outputs['Vector'], k.attr('col').outputs['Vector']
    rim, cav, kind = (k.attr(n).outputs['Fac'] for n in ('rim', 'cav', 'kind'))
    M, X = k.math, k.mix
    scaled = lambda v: k.add('ShaderNodeVectorMath', {0: rest, 1: v}, operation='MULTIPLY').outputs[0]
    noise = lambda s, d=5, r=.58, w=0.0, v=None: k.add('ShaderNodeTexNoise', {'Vector': v or rest, 'Scale': s, 'Detail': d, 'Roughness': r, 'Distortion': w}).outputs[0]
    is_ = [M('COMPARE', kind, i, .3) for i in range(10)]
    dark = lambda f, base, c, amt: X(M('MULTIPLY', f, amt), base, c)
    times = lambda base, c: X(1, base, (*c, 1), 'MULTIPLY')
    big, mid, fine = noise(1.3, 4), noise(4.5, 5, .55, .4), noise(20, 3)
    streak = noise(1, 5, .6, .8, scaled((26, 26, 4)))
    # cloth: worn high places, grubby low ones, a coarse weave
    weave = M('MULTIPLY', M('SINE', M('MULTIPLY', k.add('ShaderNodeSeparateXYZ', {0: rest}).outputs[2], 95)), M('SINE', M('MULTIPLY', M('ADD', k.add('ShaderNodeSeparateXYZ', {0: rest}).outputs[0], k.add('ShaderNodeSeparateXYZ', {0: rest}).outputs[1]), 80)))
    base = X(M('MULTIPLY', k.step(mid, .44, .70), .50), col, times(col, (1.42, 1.36, 1.25)))
    base = X(M('MULTIPLY', k.step(mid, .52, .32), .36), base, times(col, (.58, .52, .48)))
    stain = M('MULTIPLY', k.step(big, .55, .68), M('ADD', is_[0], is_[3]))
    base = X(M('MULTIPLY', stain, .24), base, times(col, (.48, .38, .28)))
    # skin: blotches and pores
    sk = X(M('MULTIPLY', k.step(noise(3.2, 4), .48, .66), .30), col, times(col, (1.10, .80, .70)))
    sk = X(M('MULTIPLY', k.step(noise(5.5, 4), .56, .36), .28), sk, times(col, (.74, .66, .62)))
    sk = X(M('MULTIPLY', k.step(noise(30, 2), .60, .70), .22), sk, times(col, (.66, .48, .40)))
    base = X(is_[4], base, sk)
    # hair and fur: strands
    hr = X(k.step(streak, .36, .66), times(col, (.42, .38, .36)), times(col, (1.45, 1.40, 1.32)))
    base = X(is_[5], base, hr)
    # metal: rust and polish; wood: long grain
    mt = X(M('MULTIPLY', k.step(mid, .50, .64), .60), col, c4('#7a4424'))
    base = X(is_[6], base, mt)
    grain = noise(1, 6, .62, 1.4, k.attr('eye').outputs['Vector'])
    wd = X(k.step(grain, .34, .64), times(col, (.46, .40, .36)), times(col, (1.38, 1.30, 1.20)))
    wd = X(M('MULTIPLY', k.step(big, .56, .70), .35), wd, c4('#56603e'))
    base = X(is_[7], base, wd)
    fd = X(k.step(noise(3.0, 5), .40, .62), times(col, (.62, .50, .40)), times(col, (1.30, 1.22, 1.10)))
    base = X(is_[9], base, fd)
    base = X(M('MULTIPLY', M('MULTIPLY', rim, k.step(fine, .30, .55)), .60), base, times(col, (1.9, 1.75, 1.5)))
    base = X(M('MULTIPLY', cav, M('ADD', M('MULTIPLY', is_[4], -.20), .80)), base, times(col, (.20, .13, .11)))
    # eye
    sep = k.add('ShaderNodeSeparateXYZ', {0: k.attr('eye').outputs['Vector']})
    ang = M('ARCCOSINE', M('MULTIPLY', sep.outputs[1], -1))
    iris = X(k.step(ang, .24, .44), c4('#7d6a44'), c4('#3a2c18'))
    iris = X(k.step(ang, .215, .19), iris, c4('#0d0a08'))
    white = X(M('MULTIPLY', k.step(ang, .8, 1.6), .55), c4('#e9e0cf'), c4('#b98670'))
    base = X(is_[1], base, X(k.step(ang, .455, .485), iris, white))
    base = X(is_[2], base, X(M('MULTIPLY', k.step(mid, .4, .65), .4), col, times(col, (.6, .5, .45))))

    rough = M('ADD', M('MULTIPLY', mid, .18), .74)
    for i, drop in ((1, .78), (2, .62), (3, .30), (4, .28), (5, .10), (6, .44), (7, .06), (8, .22), (9, .16)):
        rough = M('SUBTRACT', rough, M('MULTIPLY', is_[i], drop))
    rough = M('ADD', rough, M('MULTIPLY', cav, .10), clamp=True)

    skin_h = M('ADD', M('MULTIPLY', noise(26, 3), .05), M('MULTIPLY', mid, .10))
    h = M('ADD', M('MULTIPLY', weave, .006), M('ADD', M('MULTIPLY', mid, .30), M('MULTIPLY', fine, .05)))
    h = X(is_[4], h, skin_h)
    h = X(is_[5], h, M('MULTIPLY', streak, .38))
    h = X(is_[7], h, M('MULTIPLY', grain, .50))
    h = M('MULTIPLY', h, M('SUBTRACT', 1, M('ADD', is_[1], is_[2]), clamp=True))
    bump = k.add('ShaderNodeBump', {'Strength': 1.0, 'Distance': .07, 'Height': h})
    bsdf = k.add('ShaderNodeBsdfPrincipled', {'Base Color': base, 'Roughness': rough, 'Normal': bump.outputs[0], 'Metallic': 0.0, 'Specular IOR Level': .4})
    data = k.add('ShaderNodeCombineColor', {0: rough, 1: is_[4], 2: 0.0})
    data.name = 'data'
    k.add('ShaderNodeOutputMaterial', {0: bsdf.outputs[0]})

def to_mesh(name, build, faces=None, ref=None):
    """build(face or None) returns a Builder. ref lets the finer copy share the game model's texture space."""
    b = build(None)
    V = np.concatenate(b.v)
    me = bpy.data.meshes.new(name)
    me.from_pydata(V.tolist(), [], b.f)
    parts = (ref or b).parts
    S, place = F.pack(parts, .03)
    uv = np.array(b.uv, float)
    for i, (start, count, w, h) in enumerate(b.parts):
        x, y, turn = place[i]
        q = uv[start:start + count] / (w, h) * parts[i][2:]
        w, h = parts[i][2:]
        if turn:
            q = np.stack([q[..., 1], w - q[..., 0]], -1)
        uv[start:start + count] = (q + (x, y)) / S
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.reshape(-1))
    for n, kind, data, field in (('col', 'FLOAT_VECTOR', np.concatenate(b.col), 'vector'), ('eye', 'FLOAT_VECTOR', np.concatenate(b.eye), 'vector'), ('rest', 'FLOAT_VECTOR', V, 'vector'),
                                 ('rim', 'FLOAT', np.concatenate(b.rim), 'value'), ('cav', 'FLOAT', np.concatenate(b.cav), 'value'), ('kind', 'FLOAT', np.concatenate(b.kind), 'value')):
        me.attributes.new(n, kind, 'POINT').data.foreach_set(field, np.asarray(data, float).reshape(-1))
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me)
    for bone, vs in b.w.items():
        g = ob.vertex_groups.new(name=bone)
        by = {}
        for i, w in vs:
            by.setdefault(round(w, 2), []).append(i)
        for w, ids in by.items():
            if w > 0:
                g.add(ids, w, 'REPLACE')
    if faces:
        ob.shape_key_add(name='Basis')
        for k, fc in faces.items():
            key = ob.shape_key_add(name=k, from_mix=False)
            key.data.foreach_set('co', np.concatenate(build(fc).v).reshape(-1))
            key.value = 0
    return ob, b

def recalc(ob, b):
    """Turns each closed part outwards by its own volume; quicker and safer than guessing on loose sheets."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()

def studio(height=7.6, mid=3.2):
    sc = st.fresh_scene()
    st.studio(sc)
    for v in ('front', 'side', 'back'):
        c = sc.objects['FS_' + v]; c.data.ortho_scale = height; c.location.z = mid
    return sc

def bake(low, hi, b, name, N, ao_samples=12, ao_dist=1.2):
    sc = bpy.context.scene
    hi.data.materials.clear(); hi.data.materials.append(material('Folk_paint', folk_paint))
    nodes = hi.data.materials[0].node_tree.nodes
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    src = lambda s: bsdf.inputs[s].links[0].from_socket
    low.hide_render, hi.hide_render = True, False
    m = 5 if N <= 1024 else 9
    col = fb.bake(hi, 'b_col', N, src('Base Color'), margin=m)[..., :3]
    data = fb.bake(hi, 'b_data', N, nodes['data'].outputs[0], margin=m)[..., :3]
    t = hi.data.materials[0].node_tree
    v = t.nodes.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = v.inputs[2].default_value = (.5, .5, .5)
    t.links.new(src('Normal'), v.inputs[0])
    nhi = fb.bake(hi, 'b_nhi', N, v.outputs[0], margin=m)[..., :3]
    t.nodes.remove(v)
    if sc.world:
        sc.world.light_settings.distance = ao_dist
    ao = fb.bake(hi, 'b_ao', N // 2, None, 'AO', samples=ao_samples, margin=4)[..., 0]
    low.hide_render, hi.hide_render = False, True
    lows = {}
    for k in ('n', 't'):
        mt, sock = fb.probe(k); low.data.materials.clear(); low.data.materials.append(mt)
        lows[k] = fb.bake(low, 'b_' + k, N, sock, margin=m)[..., :3]
    maps = compose(low, b, name, col, data, nhi, lows['n'], lows['t'], ao)
    low.data.materials.clear(); low.data.materials.append(final(maps, name))
    return maps

def compose(low, b, name, col, data, nhi, n, t, ao):
    N = col.shape[0]
    ao = np.kron(ao, np.ones((2, 2), np.float32))
    for _ in range(4):
        ao = (ao + np.roll(ao, 2, 0) + np.roll(ao, -2, 0) + np.roll(ao, 2, 1) + np.roll(ao, -2, 1)) / 5
    ao = np.clip(ao * 1.15, 0, 1)
    S, place = F.pack(b.parts, .03)
    empty = np.abs(n).sum(-1) < 1e-4
    u = fb.unit
    n, t, nhi = u(n * 2 - 1), t * 2 - 1, u(nhi * 2 - 1)
    t = u(t - n * (t * n).sum(-1, keepdims=True))
    bt = np.cross(n, t) * fb.handedness(low, b.parts, place, S, N)[..., None]
    tn = u(np.stack([(nhi * t).sum(-1), (nhi * bt).sum(-1), np.maximum((nhi * n).sum(-1), .15)], -1))
    tn[empty] = (0, 0, 1)
    shade = (.34 + .66 * fb.smooth(.05, .85, ao))[..., None]
    c = col * shade * (1 - (1 - np.array([1.0, .84, .74], np.float32)) * (1 - shade))
    srgb = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
    orm = np.stack([ao, np.clip(data[..., 0], .05, 1), data[..., 1]], -1)          # blue holds the skin mask, not metal
    return fb.save(name + '_color', srgb, True), fb.save(name + '_orm', orm, False), fb.save(name + '_normal', tn * .5 + .5, False)

def final(maps, name):
    old = bpy.data.materials.get('M_' + name)
    if old:
        bpy.data.materials.remove(old)
    m = bpy.data.materials.new('M_' + name)
    if not m.node_tree:
        m.use_nodes = True
    k = st.Nodes(m)
    c, o, n = (k.add('ShaderNodeTexImage', image=im) for im in maps)
    sep = k.add('ShaderNodeSeparateColor', {0: o.outputs[0]})
    nm = k.add('ShaderNodeNormalMap', {'Strength': 1.0, 'Color': n.outputs[0]})
    zero = k.math('MULTIPLY', sep.outputs[2], 0.0)
    bsdf = k.add('ShaderNodeBsdfPrincipled', {'Base Color': c.outputs[0], 'Roughness': sep.outputs[1], 'Metallic': zero, 'Normal': nm.outputs[0]})
    bsdf.name = 'bsdf'
    m['sep'] = sep.name
    k.add('ShaderNodeOutputMaterial', {0: bsdf.outputs[0]})
    return m

def rig(ob, bones, coll):
    arm = bpy.data.armatures.new('Rig')
    r = bpy.data.objects.new('Rig', arm)
    coll.objects.link(r)
    bpy.context.view_layer.objects.active = r
    bpy.ops.object.mode_set(mode='EDIT')
    made = {}
    for n, (h, t, parent) in bones.items():
        e = arm.edit_bones.new(n); e.head, e.tail = h, t
        if parent:
            e.parent = made[parent]
        made[n] = e
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.parent = r
    ob.modifiers.new('rig', 'ARMATURE').object = r
    return r

def clean(o, keep_uv=True):
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-6], context='FACES_ONLY')
    bm.to_mesh(o.data); bm.free()
    for a in ('col', 'eye', 'rest', 'rim', 'cav', 'kind'):
        if a in o.data.attributes:
            o.data.attributes.remove(o.data.attributes[a])

def split_head(low, coll, head):
    out = []
    for name, want in (('Head', True), ('Body', False)):
        o = low.copy(); o.data = low.data.copy(); o.name = o.data.name = name
        coll.objects.link(o)
        ids = {g.index for g in o.vertex_groups if g.name in head}
        bm = bmesh.new(); bm.from_mesh(o.data)
        dl = bm.verts.layers.deform.active
        seen = {}                                                        # whole parts stay together: no seams through a hood
        drop = []
        bm.verts.ensure_lookup_table()
        for v in bm.verts:
            if v.index in seen:
                continue
            stack, isle = [v], []
            seen[v.index] = 1
            while stack:
                q = stack.pop(); isle.append(q)
                for e in q.link_edges:
                    w = e.other_vert(q)
                    if w.index not in seen:
                        seen[w.index] = 1; stack.append(w)
            hd = sum(max(q[dl].items(), key=lambda z: z[1])[0] in ids for q in isle) == len(isle)
            if hd != want:
                drop += isle
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
        bm.to_mesh(o.data); bm.free()
        if not want:
            o.shape_key_clear()
        clean(o)
        out.append(o)
    return out

def export(objs, name, active, morph=True):
    sc = bpy.context.scene
    for o in objs:                                                       # link the real metal channel to zero: the game reads the mask itself
        mt = o.data.materials[0] if o.type == 'MESH' else None
        if mt and 'sep' in mt:
            t = mt.node_tree
            t.links.new(t.nodes[mt['sep']].outputs[2], t.nodes['bsdf'].inputs['Metallic'])
    for o in sc.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = active
    for o in objs:
        if o.type == 'MESH' and o.data.shape_keys:
            for k in o.data.shape_keys.key_blocks:
                k.value = 0
    path = st.ROOT + f'/art/blender/export/{name}.glb'
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, use_active_scene=True, export_yup=True, export_animations=False, export_morph=morph, export_morph_normal=morph,
                              export_skins=True, export_def_bones=False, export_image_format='AUTO', export_tangents=False, export_apply=False)
    tris = 0
    for o in objs:
        if o.type == 'MESH':
            o.data.calc_loop_triangles(); tris += len(o.data.loop_triangles)
    return tris

def shots(name, views=(('front', 420, 620), ('side', 420, 620), ('back', 420, 620)), samples=8):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = samples
    os.makedirs(OUT + 'folk', exist_ok=True)
    for v, w, h in views:
        st.shoot(sc, v, OUT + f'folk/{name}_{v}.png', w, h)

"""Bakes the flea's textures. The finer copy shares the game model's texture space, so each map is baked
from its own surface and the normal map is worked out pixel by pixel. No detail can bleed between parts."""
import numpy as np
import bpy
import flea_stage as st

OUT = st.ROOT + '/art/blender/bake/'

def image(name, size):
    im = bpy.data.images.get(name)
    if im:
        bpy.data.images.remove(im)
    im = bpy.data.images.new(name, size, size, float_buffer=True, alpha=True)
    im.colorspace_settings.name = 'Non-Color'
    return im

def pixels(im):
    a = np.empty(len(im.pixels), np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(im.size[1], im.size[0], 4)

def bake(ob, name, size, socket=None, kind='EMIT', samples=1, margin=10):
    """Bakes one shader output (sent through an emitter), or a built-in pass such as AO."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = False
    m = ob.data.materials[0]
    t = m.node_tree
    im = image(name, size)
    tex = t.nodes.new('ShaderNodeTexImage')
    tex.image = im
    t.nodes.active = tex
    out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL')
    was = out.inputs[0].links[0].from_socket
    em = None
    if socket is not None:
        em = t.nodes.new('ShaderNodeEmission')
        t.links.new(socket, em.inputs[0])
        t.links.new(em.outputs[0], out.inputs[0])
    for o in sc.objects:
        o.select_set(o == ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type=kind, margin=margin, use_clear=True)
    t.links.new(was, out.inputs[0])
    t.nodes.remove(tex)
    if em:
        t.nodes.remove(em)
    return pixels(im)

def unit(v):
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)

def probe(kind):
    """A plain material giving the surface's normal or tangent as colour."""
    m = bpy.data.materials.new('FS_probe_' + kind)
    if not m.node_tree:
        m.use_nodes = True
    k = st.Nodes(m)
    src = k.add('ShaderNodeNewGeometry').outputs['Normal'] if kind == 'n' else k.add('ShaderNodeTangent', direction_type='UV_MAP').outputs[0]
    half = k.add('ShaderNodeVectorMath', {0: src, 1: (.5, .5, .5), 2: (.5, .5, .5)}, operation='MULTIPLY_ADD').outputs[0]
    em = k.add('ShaderNodeEmission', {0: half})
    k.add('ShaderNodeOutputMaterial', {0: em.outputs[0]})
    return m, half

def save(name, a, srgb):
    size = a.shape[0]
    old = bpy.data.images.get(name)
    if old:
        bpy.data.images.remove(old)
    im = bpy.data.images.new(name, size, size, alpha=False)
    im.colorspace_settings.name = 'sRGB' if srgb else 'Non-Color'
    rgba = np.ones((size, size, 4), np.float32)
    rgba[..., :3] = np.clip(a, 0, 1)
    im.pixels.foreach_set(rgba.reshape(-1))
    im.filepath_raw = OUT + name + '.png'
    im.file_format = 'PNG'
    im.save()
    return im

def handedness(low, parts, place, S, N):
    """+1 or -1 for every pixel: mirrored limbs have their texture running the other way."""
    sg = np.ones((N, N), np.float32)
    uv = low.data.uv_layers[0].data
    for i, (start, count, w, h) in enumerate(parts):
        total = 0.0
        for f in range(start, start + count, max(1, count // 12)):
            q = [uv[l].uv for l in low.data.polygons[f].loop_indices]
            total += sum(q[a][0] * q[(a + 1) % 4][1] - q[(a + 1) % 4][0] * q[a][1] for a in range(4))
        x, y, turn = place[i]
        ww, hh = (h, w) if turn else (w, h)
        a, c = int(max(0, (y - .03) / S * N)), int(max(0, (x - .03) / S * N))
        sg[a:int((y + hh + .03) / S * N) + 1, c:int((x + ww + .03) / S * N) + 1] = 1 if total > 0 else -1
    return sg

def compose(low, builder):
    col, rough, nhi, n, t, ao = (np.load(OUT + f + '.npy') for f in ('col', 'rough', 'nhi', 'low_n', 'low_t', 'ao'))
    N = col.shape[0]
    k = N // ao.shape[0]
    if k > 1:
        ao = np.kron(ao, np.ones((k, k), np.float32))
    for _ in range(3):                                                  # soften the sampling grain
        ao = (ao + np.roll(ao, k, 0) + np.roll(ao, -k, 0) + np.roll(ao, k, 1) + np.roll(ao, -k, 1)) / 5
    ao = np.clip(ao * 1.15, 0, 1)
    S, place = st.flea.pack(builder.parts)
    empty = np.abs(n).sum(-1) < 1e-4
    n, t, nhi = unit(n * 2 - 1), t * 2 - 1, unit(nhi * 2 - 1)
    t = unit(t - n * (t * n).sum(-1, keepdims=True))
    b = np.cross(n, t) * handedness(low, builder.parts, place, S, N)[..., None]
    tn = np.stack([(nhi * t).sum(-1), (nhi * b).sum(-1), np.maximum((nhi * n).sum(-1), .15)], -1)
    tn = unit(tn)
    tn[empty] = (0, 0, 1)
    # painted-in shade, warm rather than black, so he keeps the drawn look of the pictures in any light
    shade = (0.30 + 0.70 * smooth(0.05, .85, ao))[..., None]
    warm = np.array([1.0, .86, .74], np.float32)
    c = col * shade * (1 - (1 - warm) * (1 - shade))
    srgb = np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
    orm = np.stack([ao, np.clip(rough, .05, 1), np.zeros_like(rough)], -1)
    return save('flea_color', srgb, True), save('flea_orm', orm, False), save('flea_normal', tn * .5 + .5, False)

def smooth(a, b, x):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)

def final_material(maps):
    old = bpy.data.materials.get('Flea_skin')
    if old:
        bpy.data.materials.remove(old)
    m = bpy.data.materials.new('Flea_skin')
    if not m.node_tree:
        m.use_nodes = True
    k = st.Nodes(m)
    c, o, n = (k.add('ShaderNodeTexImage', image=im) for im in maps)
    sep = k.add('ShaderNodeSeparateColor', {0: o.outputs[0]})
    nm = k.add('ShaderNodeNormalMap', {'Strength': 1.0, 'Color': n.outputs[0]})
    bsdf = k.add('ShaderNodeBsdfPrincipled', {'Base Color': c.outputs[0], 'Roughness': sep.outputs[1], 'Metallic': sep.outputs[2], 'Normal': nm.outputs[0]})
    k.add('ShaderNodeOutputMaterial', {0: bsdf.outputs[0]})
    return m

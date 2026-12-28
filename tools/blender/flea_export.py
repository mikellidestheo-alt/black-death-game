"""Splits off the head (the only part with faces, so the rest stays cheap) and writes the GLB and the .blend."""
import bmesh
import bpy
import flea_stage as st

HEAD = ('head', 'eye.L', 'eye.R', 'antenna.L', 'antenna.R')

def split(low, coll):
    out = []
    for name, want in (('FleaHead', True), ('FleaBody', False)):
        o = low.copy()
        o.data = low.data.copy()
        o.name = o.data.name = name
        coll.objects.link(o)
        names = {g.index: g.name for g in o.vertex_groups}
        bm = bmesh.new()
        bm.from_mesh(o.data)
        dl = bm.verts.layers.deform.active
        drop = [v for v in bm.verts if (max(v[dl].items(), key=lambda q: q[1])[0] in [i for i, n in names.items() if n in HEAD]) != want]
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
        # the closed tips of tubes and hairs are drawn with zero-size triangles: remove those
        bmesh.ops.triangulate(bm, faces=bm.faces)
        flat = [f for f in bm.faces if f.calc_area() < 1e-7]
        bmesh.ops.delete(bm, geom=flat, context='FACES_ONLY')
        bm.to_mesh(o.data)
        bm.free()
        if not want:
            o.shape_key_clear()
        for a in ('col', 'eye', 'rest', 'rim', 'cav', 'kind'):
            if a in o.data.attributes:
                o.data.attributes.remove(o.data.attributes[a])
        out.append(o)
    return out

def export(sc, low, rig):
    for o in list(sc.objects):
        if o.name.startswith(('FleaHead', 'FleaBody')):
            bpy.data.objects.remove(o)
    parts = split(low, sc.collection)
    for o in sc.objects:
        o.select_set(o in parts or o == rig)
    bpy.context.view_layer.objects.active = rig
    for o in parts:
        if o.data.shape_keys:
            for k in o.data.shape_keys.key_blocks:
                k.value = 0
    bpy.ops.export_scene.gltf(
        filepath=st.ROOT + '/art/blender/export/flea.glb', export_format='GLB', use_selection=True, use_active_scene=True, export_yup=True,
        export_animations=True, export_animation_mode='ACTIONS', export_morph=True, export_morph_normal=True, export_morph_animation=False,
        export_skins=True, export_def_bones=False, export_image_format='AUTO', export_tangents=False, export_apply=False,
        export_force_sampling=True, export_optimize_animation_size=True)
    tris = 0
    for o in parts:
        o.data.calc_loop_triangles()
        tris += len(o.data.loop_triangles)
        o.hide_render = True
        o.hide_set(True)
    return tris

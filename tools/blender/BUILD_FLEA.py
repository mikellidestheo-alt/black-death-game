"""Whole recipe, one step per call because Blender freezes while it works (about two minutes in all):
   for s in model paint shade finish; do sed "s/^STEP = .*/STEP = '$s'/" tools/blender/BUILD_FLEA.py | python3 tools/blender_run.py -; done
   npm run model:flea"""
STEP = 'model'
import importlib, sys
import bpy
import numpy as np
sys.path.insert(0, '/home/theo/Claude/black-death-game/tools/blender')
import flea_stage as st, flea_bake as fb, flea_rig as fr, flea_export as fe
if STEP == 'model':
    for m in (st, fb, fr, fe):
        importlib.reload(m)


if STEP == 'model':
    sc=st.fresh_scene(); st.studio(sc)
    st.flea.HI=1
    low,Suv,lb=st.flea.make_mesh('Flea'); sc.collection.objects.link(low); st.tidy_normals(low)
    st.flea.HI=4
    hi,_,hb=st.flea.make_mesh('FleaFine',only=(),ref=lb); sc.collection.objects.link(hi); st.tidy_normals(hi)
    st.flea.HI=1
    hi.shape_key_clear()
    sub=hi.modifiers.new('fine','SUBSURF'); sub.render_levels=sub.levels=1
    mat,_=st.painted(); hi.data.materials.append(mat)
    low.data.calc_loop_triangles()
    result={'low':len(low.data.loop_triangles),'fine':len(hi.data.polygons),'parts':len(lb.parts),'uv':Suv}

if STEP == 'paint':
    sc=bpy.data.scenes['FleaStudio']; hi=sc.objects['FleaFine']; low=sc.objects['Flea']
    N=2048
    nodes=hi.data.materials[0].node_tree.nodes
    bsdf=next(n for n in nodes if n.type=='BSDF_PRINCIPLED')
    g=lambda name:(bsdf.inputs[name].links[0].from_socket)
    low.hide_render=True; hi.hide_render=False
    np.save(fb.OUT+'col.npy',fb.bake(hi,'b_col',N,g('Base Color'),samples=1)[...,:3])
    np.save(fb.OUT+'rough.npy',fb.bake(hi,'b_rough',N,g('Roughness'),samples=1)[...,0])
    bump=bsdf.inputs['Normal'].links[0].from_socket
    t=hi.data.materials[0].node_tree
    v=t.nodes.new('ShaderNodeVectorMath'); v.operation='MULTIPLY_ADD'; v.inputs[1].default_value=v.inputs[2].default_value=(.5,.5,.5)
    t.links.new(bump,v.inputs[0])
    np.save(fb.OUT+'nhi.npy',fb.bake(hi,'b_nhi',N,v.outputs[0],samples=1)[...,:3])
    t.nodes.remove(v)
    result={}

if STEP == 'shade':
    sc=bpy.data.scenes['FleaStudio']; hi=sc.objects['FleaFine']; low=sc.objects['Flea']; N=2048
    low.hide_render=False; hi.hide_render=True
    for k in ('n','t'):
        m,sock=fb.probe(k); low.data.materials.clear(); low.data.materials.append(m)
        np.save(fb.OUT+'low_'+k+'.npy',fb.bake(low,'b_'+k,N,sock)[...,:3])
    low.hide_render=True; hi.hide_render=False
    sc.world.light_settings.distance=1.6
    ao=fb.bake(hi,'b_ao',1024,None,'AO',samples=16,margin=6)[...,0]
    np.save(fb.OUT+'ao.npy',ao)
    result={}

if STEP == 'finish':
    sc=bpy.data.scenes['FleaStudio']; low=sc.objects['Flea']; hi=sc.objects['FleaFine']
    st.flea.HI=1; b=st.flea.build(st.flea.NEUTRAL)
    maps=fb.compose(low,b)
    low.data.materials.clear(); low.data.materials.append(fb.final_material(maps))
    low.hide_render=False; hi.hide_render=True
    sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=16
    kb=low.data.shape_keys.key_blocks
    for k in kb[1:]: k.value=0
    kb['smug'].value=1
    R=fb.OUT+'prev/'
    for v in ('front','side','back'): st.shoot(sc,v,R+v+'.png',500,700)
    st.shoot(sc,'face',R+'face.png',700,600)
    result={}
    sc=bpy.data.scenes['FleaStudio']; low=sc.objects['Flea']
    sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=8
    R=fb.OUT+'prev/'
    if low.parent is None: rig=fr.build_rig(low,sc.collection)
    rig=sc.objects['FleaRig']
    kb=low.data.shape_keys.key_blocks
    def faces(n):
        for k in kb[1:]: k.value=1.0 if k.name==n else 0
    for n in ('smug','delight','bored','fear','disgust','neutral','talk','cough','blink'):
        faces(n); st.shoot(sc,'face',R+'f_'+n+'.png',460,400)
    faces('smug'); fr.animate(rig)
    c=sc.objects['FS_hero'];
    for n,f in (('idle',20),('walk',4),('crouch',4),('hop',4),('land',4),('talk',20),('gloat',10),('recoil',8),('cough',8)):
        fr.pose(rig,n,f); st.shoot(sc,'hero',R+'a_'+n+'.png',420,420)
    fr.pose(rig,'idle',0)
    result={}
    sc=bpy.data.scenes['FleaStudio']; low=sc.objects['Flea']; rig=sc.objects['FleaRig']; hi=sc.objects['FleaFine']
    fr.pose(rig,'idle',0)
    tris=fe.export(sc,low,rig)
    kb=low.data.shape_keys.key_blocks
    def faces(n):
        for k in kb[1:]: k.value=1.0 if k.name==n else 0
    faces('smug'); sc.render.engine='BLENDER_EEVEE'; sc.eevee.taa_render_samples=32
    R=fb.OUT+'prev/'
    for v in ('front','side','back'): st.shoot(sc,v,R+v+'.png',750,1050)
    st.shoot(sc,'hero',R+'hero.png',1000,1000)
    for im in list(bpy.data.images):
        if im.name.startswith('b_'): bpy.data.images.remove(im)
        elif im.name.startswith('flea_') and not im.packed_file: im.pack()
    bpy.ops.wm.save_as_mainfile(filepath=st.ROOT+'/art/blender/flea.blend',copy=True,compress=True)
    result={'tris':tris}

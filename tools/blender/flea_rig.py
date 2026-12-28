"""Skeleton, skinning and movements. The feet belong to the ground and the thighs to the body, so the
coiled springs between them squash and stretch by themselves."""
import math
import bpy
import numpy as np
from mathutils import Quaternion, Vector
import flea

FPS = 30

def bones():
    J, HC = flea.J, flea.HC
    out = {'root': ((0, 0, 0), (0, 0, .6), None), 'body': ((0, .35, 2.7), (0, .35, 3.9), 'root'), 'head': ((0, -.55, 4.35), (0, -.55, 5.3), 'body')}
    for s, S in ((1, '.L'), (-1, '.R')):
        f = lambda p: (p[0] * s, p[1], p[2])
        e = HC + flea.EYE_C
        out['eye' + S] = (f(e), f(e + (0, -.4, 0)), 'head')
        a = HC + (0.28, -.42, .82)
        out['antenna' + S] = (f(a), f(a + (.08, -.05, .4)), 'head')
        for n in ('armA', 'armB'):
            p = J[n]
            out[n + '_up' + S] = (f(p[0]), f(p[1]), 'body')
            out[n + '_low' + S] = (f(p[1]), f(p[2]), n + '_up' + S)
            out[n + '_hand' + S] = (f(p[2]), f(p[3]), n + '_low' + S)
        out['thigh' + S] = (f(J['hip']), f(J['knee']), 'body')
        out['foot' + S] = (f(J['ankle']), f(J['toe']), 'root')
        out['shin' + S] = (f(J['ankle']), f(J['heel0']), 'foot' + S)
    return out

def build_rig(ob, coll):
    arm = bpy.data.armatures.new('FleaRig')
    rig = bpy.data.objects.new('FleaRig', arm)
    coll.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    made = {}
    for n, (h, t, parent) in bones().items():
        b = arm.edit_bones.new(n)
        b.head, b.tail = h, t
        if parent:
            b.parent = made[parent]
        made[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    ob.parent = rig
    ob.modifiers.new('rig', 'ARMATURE').object = rig
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
    return rig

AXES = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}

class Clip:
    """Keys written in plain directions: x turns nod, y turns tilt, z turns swivel; degrees and units."""
    def __init__(self, rig, name, frames):
        self.rig, self.frames = rig, frames
        for pb in rig.pose.bones:
            pb.location, pb.rotation_quaternion, pb.scale = (0, 0, 0), (1, 0, 0, 0), (1, 1, 1)
        old = bpy.data.actions.get(name)
        if old:
            bpy.data.actions.remove(old)
        self.act = bpy.data.actions.new(name)
        self.act.use_fake_user = True
        rig.animation_data_create().action = self.act

    def key(self, f, **bones):
        """key(0, body=dict(z=-.2, rx=5)). A name ending in _LR keys both sides, mirrored."""
        for n, v in bones.items():
            if n.endswith('_LR'):
                self._one(f, n[:-3] + '.L', v, 1)
                self._one(f, n[:-3] + '.R', v, -1)
            else:
                n = n[:-2] + '.' + n[-1] if n[-2:] in ('_L', '_R') else n
                self._one(f, n, v, 1)
        return self

    def _one(self, f, n, v, s):
        pb = self.rig.pose.bones[n]
        rest = pb.bone.matrix_local.to_quaternion()
        inv = rest.inverted()
        q = Quaternion()
        for a in 'xyz':
            d = v.get('r' + a, 0) * (1 if a == 'x' else s)
            q = Quaternion(AXES[a], math.radians(d)) @ q
        pb.rotation_quaternion = inv @ q @ rest
        pb.location = inv @ Vector((v.get('x', 0) * s, v.get('y', 0), v.get('z', 0)))
        k = v.get('s', 1.0)                                   # squash: taller and thinner, or the other way
        pb.scale = (1 / math.sqrt(k), k, 1 / math.sqrt(k))
        for path in ('location', 'rotation_quaternion', 'scale'):
            pb.keyframe_insert(path, frame=f)

def animate(rig):
    bpy.context.scene.render.fps = FPS
    sn = lambda f, n, p=0.0: math.sin(math.tau * (f / n + p))

    n = 90
    c = Clip(rig, 'idle', n)
    for f in range(0, n + 1, 9):
        a = sn(f, n / 2)
        c.key(f, body=dict(z=-.05 + .045 * a, rx=1.0 * a, s=1 + .012 * a), head=dict(rx=-1.5 * a, ry=2.0 * sn(f, n), rz=3 * sn(f, n, .2)),
              antenna_L=dict(ry=7 * sn(f, n / 2, .1), rx=5 * sn(f, n, .3)), antenna_R=dict(ry=8 * sn(f, n / 2, .45), rx=6 * sn(f, n)),
              armA_up_LR=dict(rx=3 * a), armA_low_LR=dict(rz=7 * sn(f, n / 3)), armA_hand_LR=dict(rx=9 * sn(f, n / 3, .2)), armB_up_LR=dict(ry=-2 * a), armB_hand_LR=dict(rx=6 * sn(f, n / 2, .3)))

    n = 24
    c = Clip(rig, 'walk', n)
    for f in range(0, n + 1, 3):
        def leg(p):
            t = (f / n + p) % 1
            fwd = math.cos(math.tau * t)
            up = max(0.0, -math.sin(math.tau * t))
            return dict(y=-.42 * fwd, z=.42 * up, rx=-22 * up)
        c.key(f, body=dict(z=-.10 + .09 * sn(f, n / 2, .1), ry=4.5 * sn(f, n), rx=3, rz=4 * sn(f, n, .25)), head=dict(ry=-3 * sn(f, n), rx=-2),
              foot_L=leg(0), foot_R=leg(.5), antenna_LR=dict(rx=10 * sn(f, n / 2)),
              armA_up_L=dict(rx=14 * sn(f, n, .25)), armA_up_R=dict(rx=-14 * sn(f, n, .25)), armB_up_L=dict(rx=-18 * sn(f, n, .25)), armB_up_R=dict(rx=18 * sn(f, n, .25)))

    n = 12
    c = Clip(rig, 'crouch', n)
    for f in range(0, n + 1, 2):
        j = .02 * sn(f, n / 3)
        c.key(f, body=dict(z=-.80 + j, y=.22, rx=9, s=.93), head=dict(rx=-14), antenna_LR=dict(rx=-28 + 5 * sn(f, n / 2)),
              thigh_LR=dict(rx=-15), armA_up_LR=dict(rx=-24, ry=-10), armB_up_LR=dict(rx=-46, ry=-16), armB_low_LR=dict(rx=-20))

    n = 16
    c = Clip(rig, 'hop', n)
    for f in range(0, n + 1, 4):
        j = sn(f, n)
        c.key(f, body=dict(z=.55, y=-.10, rx=13 + 1.5 * j, s=1.06), head=dict(rx=-16), antenna_LR=dict(rx=-34 + 7 * j),
              thigh_LR=dict(rx=22), foot_LR=dict(z=-.05, y=.62, rx=38 + 3 * j), armA_up_LR=dict(rx=52, ry=-22 + 5 * j), armA_low_LR=dict(rx=22), armB_up_LR=dict(rx=20, ry=-55 + 6 * j), armB_low_LR=dict(ry=-22))

    c = Clip(rig, 'land', 16)
    c.key(0, body=dict(z=.2, rx=6), head=dict(rx=-6), foot_LR=dict(), thigh_LR=dict(), antenna_LR=dict(rx=-20), armA_up_LR=dict(rx=30, ry=-15), armB_up_LR=dict(ry=-35))
    c.key(4, body=dict(z=-.88, y=.08, rx=8, s=.88), head=dict(rx=7), foot_LR=dict(), thigh_LR=dict(rx=-14), antenna_LR=dict(rx=32), armA_up_LR=dict(rx=-10), armB_up_LR=dict(ry=-18))
    c.key(10, body=dict(z=.14, rx=-2, s=1.04), head=dict(rx=-4), foot_LR=dict(), thigh_LR=dict(), antenna_LR=dict(rx=-14), armA_up_LR=dict(rx=6), armB_up_LR=dict(ry=-6))
    c.key(16, body=dict(z=-.05), head=dict(), foot_LR=dict(), thigh_LR=dict(), antenna_LR=dict(), armA_up_LR=dict(), armB_up_LR=dict())

    n = 60
    c = Clip(rig, 'talk', n)
    for f in range(0, n + 1, 6):
        c.key(f, body=dict(z=-.05 + .03 * sn(f, n / 2), rz=4 * sn(f, n)), head=dict(rx=4 * sn(f, n / 4) - 2, ry=5 * sn(f, n), rz=7 * sn(f, n / 2, .1)),
              antenna_LR=dict(rx=9 * sn(f, n / 3)), armA_up_L=dict(rx=22 + 14 * sn(f, n / 2), ry=-16), armA_low_L=dict(rz=-18 - 16 * sn(f, n / 2, .15)), armA_hand_L=dict(rx=26 * sn(f, n / 2, .3)),
              armA_low_R=dict(rz=10 * sn(f, n / 2)), armB_up_LR=dict(ry=-3 - 3 * sn(f, n / 2)))

    n = 48
    c = Clip(rig, 'gloat', n)                                 # rubs his hands together
    for f in range(0, n + 1, 3):
        r = sn(f, n / 4)
        c.key(f, body=dict(z=-.14 + .05 * sn(f, n / 2), rx=4), head=dict(rx=5, ry=6 * sn(f, n)), antenna_LR=dict(rx=12 * sn(f, n / 2)),
              armA_up_LR=dict(rz=-14, rx=14), armA_low_L=dict(rz=-34, rx=16 + 9 * r), armA_low_R=dict(rz=34, rx=16 - 9 * r), armA_hand_L=dict(rz=-30, rx=14 * r), armA_hand_R=dict(rz=30, rx=-14 * r))

    c = Clip(rig, 'recoil', 30)
    c.key(0, body=dict(z=-.05), head=dict(), armA_up_LR=dict(), armA_low_LR=dict(), armB_up_LR=dict(), antenna_LR=dict(), thigh_LR=dict())
    c.key(5, body=dict(z=-.22, y=.55, rx=-15, s=1.04), head=dict(rx=-10, y=.05), armA_up_LR=dict(rx=55, ry=-20), armA_low_LR=dict(rx=48), armB_up_LR=dict(ry=-60), antenna_LR=dict(rx=-42), thigh_LR=dict(rx=8))
    c.key(18, body=dict(z=-.25, y=.50, rx=-13), head=dict(rx=-7, rz=6), armA_up_LR=dict(rx=52, ry=-18), armA_low_LR=dict(rx=44), armB_up_LR=dict(ry=-52), antenna_LR=dict(rx=-30), thigh_LR=dict(rx=8))
    c.key(30, body=dict(z=-.05), head=dict(), armA_up_LR=dict(), armA_low_LR=dict(), armB_up_LR=dict(), antenna_LR=dict(), thigh_LR=dict())

    c = Clip(rig, 'cough', 30)
    rest = dict(armA_up_R=dict(), armA_low_R=dict(), thigh_LR=dict())
    c.key(0, body=dict(z=-.05), head=dict(), antenna_LR=dict(), **rest)
    for f, k in ((4, -.4), (8, 1), (12, -.2), (16, .9), (20, 0), (24, .5)):
        c.key(f, body=dict(z=-.05 - .16 * max(k, 0), rx=9 * k), head=dict(rx=17 * k), antenna_LR=dict(rx=26 * k), armA_up_R=dict(rx=30, ry=12), armA_low_R=dict(rx=48, rz=16), thigh_LR=dict())
    c.key(30, body=dict(z=-.05), head=dict(), antenna_LR=dict(), **rest)

    names = [('idle', 90), ('walk', 24), ('crouch', 12), ('hop', 16), ('land', 16), ('talk', 60), ('gloat', 48), ('recoil', 30), ('cough', 30)]
    pose(rig, 'idle', 0)
    return names

def pose(rig, name, frame):
    act = bpy.data.actions[name]
    ad = rig.animation_data
    ad.action = act
    if getattr(act, 'slots', None):
        ad.action_slot = act.slots[0]
    for pb in rig.pose.bones:
        pb.location, pb.rotation_quaternion, pb.scale = (0, 0, 0), (1, 0, 0, 0), (1, 1, 1)
    bpy.context.scene.frame_set(frame)

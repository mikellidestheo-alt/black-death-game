"""Draws people in given poses, front and side, to check their arms.   ... blender -b --factory-startup -P tools/film/poses.py -- <out.png> name:pose ...
Poses come from art/film/poses.json, or from a JSON file named with --poses=."""
import sys, json
ARGS = [a for a in sys.argv[sys.argv.index('--') + 1:]]; extra = [a[8:] for a in ARGS if a.startswith('--poses=')]; ARGS = [a for a in ARGS if not a.startswith('--')]
import os; ROOT_ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); __file__ = ROOT_ + '/tools/film/film.py'; sys.argv = ['x', '--', 'none', 'none']
src = open(__file__).read().split('secs, make = SHOTS[SHOT]')[0]; exec(compile(src, __file__, 'exec'))
if extra: POSES.update(json.load(open(extra[0])))
S.frame_start, S.frame_end = 1, 24; out, jobs = ARGS[0], [a.split(':') for a in ARGS[1:]]; cols = 6; rows = -(-len(jobs) * 2 // (cols * 2)); W, H = 1.5, 1.75
sky('#ffffff', '#f4efe4', '#dfe6ea', power=.9, fill='#f3ead9'); light('SUN', (0, 9, 0), '#fff1da', 2.6, size=.05).rotation_euler = Euler((math.radians(40), 0, math.radians(30)))
for i, (n, q) in enumerate(jobs):
    c, r = i % cols, i // cols
    for k, turn in ((0, 0), (1, math.pi / 2)): Person(n, (c + k * .5) * W, 0, turn, q, y=-r * H, sway=0)
S.frame_set(12); cam = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', cam); S.collection.objects.link(o); S.camera = o; cam.type = 'ORTHO'; w, h = cols * W, rows * H; cam.ortho_scale = max(w, h)
o.location = P(w / 2 - W * .25, h / 2 - (rows - 1) * H - .05 + 0, 12); aim(o, Vector(P(w / 2 - W * .25, h / 2 - (rows - 1) * H - .05, 0)))
R = S.render; R.engine = 'BLENDER_EEVEE'; R.resolution_x = 2000; R.resolution_y = round(2000 * h / w); R.resolution_percentage = 100; S.eevee.taa_render_samples = 16; S.view_settings.view_transform = 'Standard'
R.image_settings.file_format = 'PNG'; R.filepath = out; bpy.ops.render.render(write_still=True); print('## done')

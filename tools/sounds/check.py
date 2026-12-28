"""Checks the finished sound files: python3 tools/sounds/check.py   Looks for clicks where a background loops, and prints how loud each file is."""
import json, math, os, subprocess
from array import array
os.chdir(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))); R = 44100; loops = json.load(open('src/core/loops.json')); bad = 0
db = lambda v: 20 * math.log10(max(v, 1e-6))
for f in sorted(os.listdir('public/sounds')):
    n = f[:-4]; x = array('f', subprocess.run(['ffmpeg', '-v', 'error', '-i', 'public/sounds/' + f, '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout)
    line = f'{n:10} {len(x) / R:5.2f} s  peak {db(max(map(abs, x))):6.1f}  average {db(math.sqrt(sum(v * v for v in x) / len(x))):6.1f} dB'
    if n in loops:
        a, b = int(.1 * R), int((.1 + loops[n]) * R); jump = abs(x[b - 1] - x[a]); usual = sorted(abs(x[i] - x[i - 1]) for i in range(1, len(x), 7))[int(len(x) / 7 * .99)]
        w = 400; same = math.sqrt(sum((x[a + i] - x[b + i]) ** 2 for i in range(w)) / w) / math.sqrt(sum(x[a + i] ** 2 for i in range(w)) / w)
        ok = b < len(x) and jump <= usual * 1.5; bad += not ok; line += f'  step at the join {jump:.4f} (usual {usual:.4f}), mismatch {same:.0%}  {"ok" if ok else "CLICK"}'
    print(line)
print('problems:', bad)

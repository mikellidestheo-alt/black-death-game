"""
Trims and levels the raw sound effects in art/sounds/ (not in the repo) and writes them to public/sounds/.
  python3 tools/sounds/cut.py
Background sounds loop: each file is one turn of the loop plus a little of its start again, and Sounds.ts loops inside it (see `loops`).
"""
import json, math, os, subprocess
from array import array
os.chdir(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
R, IN, OUT = 44100, 'art/sounds/', 'public/sounds/'; os.makedirs(OUT, exist_ok=True)
# name: (raw file, from, to) in seconds, trimmed to the sound itself
SPOTS = {'cough': ('cough', .24, 2.3), 'cough-bad': ('cough-bad', 0, 3.75), 'sneeze': ('sneeze', .3, 2.1), 'chicken': ('chicken', 0, 1.9), 'dog': ('dog', 0, 1.25), 'rat': ('rat', 0, 1.3),
         'bell': ('bell', 0, 4.9), 'spade': ('spade', 0, 1.4), 'knock': ('knock', 0, 1.75), 'coin': ('coin', .72, 1.45), 'reap': ('reap', .16, .8), 'owl': ('night', 6.75, 9.5)}
# name: the pieces of the raw file to use, in order. The night leaves its owl out, or it would hoot on every turn.
BEDS = {'ship': [(0, 14)], 'village': [(0, 14)], 'fire': [(0, 12)], 'hill': [(0, 14)], 'night': [(9.6, 14), (0, 6.6)], 'rain': [(0, 10)]}
MIX, AGAIN = .8, .4
def read(n): return array('f', subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{IN}{n}.mp3', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout)
def write(n, x, rate): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', rate, f'{OUT}{n}.mp3'], input=array('f', x).tobytes(), check=True)
def s(t): return int(t * R)
for n, (raw, a, b) in SPOTS.items():
    x = read(raw)[s(a):s(b)]; k, e, top, N = s(.004), s(.12), max(map(abs, x)), len(x)
    write(n, [v * .7 / top * min(1, i / k, (N - i) / e) for i, v in enumerate(x)], '96k')
loops = {}
for n, parts in BEDS.items():
    raw = read(n); x = array('f')
    for a, b in parts: x += raw[s(a):s(b)]
    m = s(MIX); y = list(x[m:]); N = len(y)
    for i in range(m): h = i / m * math.pi / 2; y[N - m + i] = y[N - m + i] * math.cos(h) + x[i] * math.sin(h)      # the end melts into the beginning
    k = .05 / math.sqrt(sum(v * v for v in y) / N); y = [math.tanh(v * k / .6) * .6 for v in y]      # the same loudness for all, with loud pops rounded off
    loops[n] = round(N / R, 4); write(n, y + y[:s(AGAIN)], '80k')
json.dump(loops, open('src/core/loops.json', 'w')); open('src/core/loops.json', 'a').write('\n')
print(loops, f'{sum(os.path.getsize(OUT + f) for f in os.listdir(OUT)) / 1000:.0f} kB')

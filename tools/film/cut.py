"""
Joins the rendered shots, the narrator, Theo's music and the game's sound effects into public/film/intro.mp4, and works out when each caption shows.
  python3 tools/film/cut.py          (needs art/film/frames from film.py, art/film/voice/0..6.mp3 and art/film/title.png from title.mjs)
"""
import json, os, subprocess, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
A, FPS, X = 'art/film/', 24, .35     # X: how long one picture melts into the next
SHOTS = [('1-village', 8.6), ('2-chart', 10.1), ('3-harbour', 8.5), ('4-dread', 4.4), ('5-sickroom', 9.6), ('6-graves', 9.2), ('7-corn', 5.4), ('8-bargain', 6.7), ('9-night', 10.2)]
start, t = [], 0
for _, d in SHOTS: start.append(t); t += d - X
END = t + X
# Which shot each spoken line begins in, and how far into the line each caption ends (from the pauses in the recording).
LINES = [(0, .5, [3.5, 7.84]), (1, .5, [2.95, 7.2, 9.1]), (2, .5, [4.4, 7.4]), (3, .5, [3.85, 9.05, 12.2]), (5, .5, [4.5, 8.12]), (6, .5, [4.7, 8.2, 10.6]), (8, .6, [3.28, 6.3])]
times, voice = [], []
for i, (s, wait, ends) in enumerate(LINES):
    at = start[s] + wait; voice.append(at); a = at
    for e in ends: times.append([round(a, 2), round(at + e + (.25 if e == ends[-1] else 0), 2)]); a = at + e
json.dump({'length': round(END, 2), 'captions': times}, open('src/ui/film-times.json', 'w')); open('src/ui/film-times.json', 'a').write('\n')
if '--times' in sys.argv: sys.exit()
os.makedirs('public/film', exist_ok=True)
cmd = ['ffmpeg', '-v', 'error', '-y']
for n, _ in SHOTS: cmd += ['-framerate', str(FPS), '-i', f'{A}frames/{n}/%04d.jpg']
v0 = len(SHOTS); cmd += ['-loop', '1', '-framerate', str(FPS), '-t', str(END), '-i', A + 'title.png']
for i in range(7): cmd += ['-i', f'{A}voice/{i}.mp3']
cmd += ['-i', 'public/music/village-day.mp3', '-i', 'public/music/the-pit.mp3']; m0 = v0 + 8
# Sounds under the pictures: (file, the shot it starts in, seconds into that shot, seconds it lasts, loudness)
FX = [('village', 0, 0, 8.6, .5), ('ship', 1, .2, 10, .35), ('ship', 2, 0, 8.6, .8), ('hill', 3, 0, 4.6, .6), ('bell', 3, .1, 4.9, .4), ('fire', 4, 0, 9.6, .5), ('cough-bad', 4, 1.2, 3.8, .3), ('cough', 4, 7, 2, .22), ('hill', 5, 0, 9.4, .8), ('bell', 5, .1, 4.9, .5), ('bell', 5, 5.1, 4.9, .35), ('village', 6, 0, 11.8, .5), ('night', 8, 0, 10.2, .5), ('owl', 8, 6.6, 2.7, .3)]
for n, *_ in FX: cmd += ['-i', f'public/sounds/{n}.mp3']
CROP = {2: 'crop=1200:675:0:0,scale=1280:720:flags=lanczos,'}     # the harbour: leaves out a stray gleam in the bottom corner
f = [f'[{i}:v]{CROP.get(i, "")}settb=AVTB,fps={FPS},format=yuv420p[s{i}]' for i in range(v0)]; last = 's0'
for i in range(1, v0): f.append(f'[{last}][s{i}]xfade=transition=fade:duration={X}:offset={start[i]:.3f}[x{i}]'); last = f'x{i}'
show = start[8] + 7.15
f.append(f'[{last}]curves=all=0/0 0.2/0.19 0.5/0.52 0.8/0.84 1/1,eq=saturation=1.1,vignette=PI/9[g]')
f.append(f'[{v0}:v]format=rgba,fade=in:st={show:.2f}:d=0.7:alpha=1[ti];[g][ti]overlay=enable=\'gte(t,{show:.2f})\',fade=in:st=0:d=0.8,fade=out:st={END - .5:.2f}:d=0.5,format=yuv420p[v]')
for i, at in enumerate(voice): f.append(f'[{v0 + 1 + i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={int(at * 1000)}:all=1[n{i}]')
f.append(''.join(f'[n{i}]' for i in range(7)) + f'amix=inputs=7:normalize=0:duration=longest,highpass=f=70,apad,atrim=0:{END:.2f},volume=5dB,alimiter=limit=.8,asplit[say][key]')
turn = start[1]
f.append(f'[{m0}:a]aresample=48000,atrim=0:{turn + 2:.2f},afade=in:st=0:d=1.2,afade=out:st={turn - .8:.2f}:d=2.2,volume=.26[day]')
# The elegy, slower, lower and muffled, as in the sickroom.
f.append(f'[{m0 + 1}:a]atrim=2.4:80,asetpts=PTS-STARTPTS,aresample=48000,asetrate=40320,aresample=48000,lowpass=f=1500,afade=in:st=0:d=2.5,adelay={int((turn - .6) * 1000)}:all=1,volume=.46[low]')
for i, (n, k, at, d, v) in enumerate(FX):
    edge = .02 if n in ('bell', 'cough', 'cough-bad', 'owl') else .5
    f.append(f'[{m0 + 2 + i}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:{d},afade=in:st=0:d={edge},afade=out:st={d - .5:.2f}:d=0.5,volume={v},adelay={int((start[k] + at) * 1000)}:all=1[e{i}]')
f.append('[day][low]' + ''.join(f'[e{i}]' for i in range(len(FX))) + f'amix=inputs={2 + len(FX)}:normalize=0:duration=longest,atrim=0:{END:.2f}[mu];[mu][key]sidechaincompress=threshold=.03:ratio=5:attack=60:release=700[duck];[duck][say]amix=inputs=2:normalize=0,afade=out:st={END - 1.4:.2f}:d=1.4,loudnorm=I=-17:TP=-1.5:LRA=11,aresample=48000[a]')
cmd += ['-filter_complex', ';'.join(f), '-map', '[v]', '-map', '[a]', '-t', f'{END:.2f}', '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-maxrate', '1900k', '-bufsize', '3800k', '-profile:v', 'high', '-level', '4.0', '-g', '48', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', 'public/film/intro.mp4']
subprocess.run(cmd, check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', '6', '-i', 'public/film/intro.mp4', '-frames:v', '1', '-q:v', '5', 'public/film/poster.jpg'], check=True)
print(f'{END:.1f} s, {os.path.getsize("public/film/intro.mp4") / 1e6:.1f} MB')

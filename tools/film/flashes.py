"""Looks for sudden flashes in the rendered shots: python3 tools/film/flashes.py   Prints the biggest change in brightness from one frame to the next, in any part of the picture."""
import os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
A = 'art/film/frames/'; W, H = 16, 9
def look(n):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{A}{n}/%04d.jpg', '-vf', f'scale={W}:{H}:flags=area,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout; k = W * H
    d = [(max(abs(raw[i + j] - raw[i + j - k]) for j in range(k)), i // k + 1) for i in range(k, len(raw), k)]
    return n, sorted(d, reverse=True)[:4]
for n, top in ThreadPoolExecutor(5).map(look, sys.argv[1:] or sorted(os.listdir(A))): print(n, 'biggest changes (0 to 255) at frame:', ', '.join(f'{a} at {f}' for a, f in top))

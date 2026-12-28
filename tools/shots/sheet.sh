#!/bin/sh
# Joins four screenshots into one sheet: sheet.sh out.png a.png b.png c.png d.png
o=$1; shift
f="scale=700:486:force_original_aspect_ratio=decrease,pad=700:486"
ffmpeg -v error -y -i "$1" -i "$2" -i "$3" -i "$4" -filter_complex "[0]$f[a];[1]$f[b];[2]$f[c];[3]$f[d];[a][b]hstack[x];[c][d]hstack[y];[x][y]vstack" "$o"

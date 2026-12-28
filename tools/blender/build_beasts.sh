#!/bin/sh
# Builds animals for the game: sh tools/blender/build_beasts.sh [names...]. Blender must be open.
cd "$(dirname "$0")/../.." || exit 1
[ $# -gt 0 ] || set -- rat chicken toad toad-dried dog
for w in "$@"; do
  sed "s/^WHO, STAGE, SIZE = .*/WHO, STAGE, SIZE = '$w', 'full', 1024/" tools/blender/BEAST.py | python3 tools/blender_run.py - | grep -vE 'Info|^$' | tr '\n' ' '
  node tools/export/compress.mjs "art/blender/export/$w.glb" "public/models/$w.glb" 512 > /dev/null && ls -s "public/models/$w.glb"
done

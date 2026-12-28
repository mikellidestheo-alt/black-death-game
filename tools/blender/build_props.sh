#!/bin/sh
# Builds sets of props for the game: sh tools/blender/build_props.sh [names...]. Blender must be open.
cd "$(dirname "$0")/../.." || exit 1
[ $# -gt 0 ] || set -- house kit market burial yard
for w in "$@"; do
  sed "s/^WHO, STAGE = .*/WHO, STAGE = '$w', 'full'/" tools/blender/PROPS.py | python3 tools/blender_run.py - | grep -vE 'Info|^$' | tr '\n' ' '
  node tools/export/compress.mjs "art/blender/export/$w.glb" "public/models/$w.glb" 1024 > /dev/null && ls -s "public/models/$w.glb"
done

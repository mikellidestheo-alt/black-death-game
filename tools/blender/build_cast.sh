#!/bin/sh
# Builds people for the game: sh tools/blender/build_cast.sh [names...]. Blender must be open. About a minute each.
cd "$(dirname "$0")/../.." || exit 1
[ $# -gt 0 ] || set -- physician hob agnes walter wisewoman apprentice priest lord sailor impostor shepherd baker oldman smith alewife spinner oldwoman fieldwoman reaper
for w in "$@"; do
  sed "s/^WHO, STAGE, SIZE = .*/WHO, STAGE, SIZE = '$w', 'full', 1024/" tools/blender/CAST.py | python3 tools/blender_run.py - | grep -vE 'INFO|^$' | tr '\n' ' '
  node tools/export/compress.mjs "art/blender/export/$w.glb" "public/models/$w.glb" 512 > /dev/null
done

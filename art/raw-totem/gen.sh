#!/usr/bin/env bash
# Asset del tema totem con Codex image_gen. Uso: ./gen.sh <nome> <ref.png> "<prompt>"
set -uo pipefail
cd "$(dirname "$0")"
NAME="$1"; REF="$2"; P="$3"
STYLE="Match the attached reference EXACTLY in rendering and design: soft 3D render of chibi designer vinyl toys, matte painted wood-like plastic, simple primitive shapes, crazy googly eyes, zig-zag shark teeth, warm caramel/chocolate wood with cream, teal and orange accents, chevron and dot patterns. Orthographic side view, no perspective tilt, no drop shadows, no text, no logos."
codex exec -s workspace-write --skip-git-repo-check \
  "Use your image generation tool to create ONE image and save it as $NAME.png in the current directory. $P $STYLE Do not write code, only generate and save the image." -i "$REF" < /dev/null > "log-$NAME.txt" 2>&1
[ -f "$NAME.png" ] && echo "ok $NAME" || echo "FAIL $NAME"

#!/usr/bin/env bash
# Asset di gioco con Codex image_gen. Uso: ./gen.sh <nome> <ref.png> "<prompt>"
set -uo pipefail
cd "$(dirname "$0")"
NAME="$1"; REF="$2"; P="$3"
STYLE="Match the rendering style of the attached reference image exactly: chunky, chubby, heavy 2D cartoon game art, thick dark plum outlines, round squashy shapes, bold saturated warm colours, cel shading with a bright rim light. Original designs, no text, no logos, no watermark."
codex exec -s workspace-write --skip-git-repo-check \
  "Use your image generation tool to create ONE image and save it as $NAME.png in the current directory. $P $STYLE Do not write code, only generate and save the image." -i "$REF" < /dev/null > "log-$NAME.txt" 2>&1
[ -f "$NAME.png" ] && echo "ok $NAME" || echo "FAIL $NAME"

#!/usr/bin/env bash
# Concept "totem" con Codex image_gen e i riferimenti di Davide. Uso: ./gen.sh <nome> "<prompt>"
set -uo pipefail
cd "$(dirname "$0")"
NAME="$1"; P="$2"
STYLE="Style from the attached references, RENDERING ONLY: soft 3D render of designer vinyl / resin art toys, matte painted plastic with subtle speckle, built from simple primitive shapes (cylinders, spheres, blocks), chunky and chibi, 'crazy' faces: huge round eyes or X eyes, zig-zag shark teeth, tongues out, wobbly. Carved-wood totem-pole look: stacked cylindrical segments, warm caramel and chocolate wood tones, cream bone details, little painted chevrons and dots, plus bright accent colours (orange, teal, red, leaf green). Respectful, no people, no headdresses, no real tribal symbols, fully original creatures, no text, no logos."
codex exec -s workspace-write --skip-git-repo-check \
  "Use your image generation tool to create ONE image and save it as $NAME.png in the current directory. $P $STYLE Do not write code, only generate and save the image." -i ref/totem.png ref/pigeon.png ref/mandrake.png < /dev/null > "log-$NAME.txt" 2>&1
[ -f "$NAME.png" ] && echo "ok $NAME" || echo "FAIL $NAME"

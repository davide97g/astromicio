#!/usr/bin/env bash
# Concept art con Codex image_gen. Uso: ./gen.sh <nome> "<prompt>"
set -uo pipefail
cd "$(dirname "$0")"
NAME="$1"; P="$2"
STYLE="Art style: chunky, heavy, chubby 2D cartoon mobile-game art in the GENRE of side-scrolling jetpack endless runners: thick dark outlines, round squashy heavy shapes, bold saturated WARM palette (oranges, ambers, magentas, warm purples, teal accents), soft cel shading with a rim light, dense and full screen with lots of chunky props, everything feels weighty and tactile. Fully original: no existing game's characters, logos, UI or look, no text in the image."
codex exec -s workspace-write --skip-git-repo-check \
  "Use your image generation tool to create ONE image and save it as $NAME.png in the current directory. $P $STYLE Do not write code, only generate and save the image." < /dev/null > "log-$NAME.txt" 2>&1
echo "done $NAME"

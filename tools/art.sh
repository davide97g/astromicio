#!/usr/bin/env bash
# Prepara art/game dai fogli grezzi del tema totem (art/raw-totem, generati con art/raw-totem/gen.sh).
# Rifallo dopo aver rigenerato un foglio. (Il vecchio tema gatto: art/raw, versione v09 di questo script nella storia git.)
set -euo pipefail
cd "$(dirname "$0")/.."
RAW=art/raw-totem
rm -rf art/cut && mkdir -p art/game art/cut
cut() { uv run -q tools/cutout.py "$RAW/$1.png" art/cut "$1" --scale "$2" --merge 6 >/dev/null; }
cut hero-run 0.6; cut hero-poses 0.6; cut vehicles 0.6; cut obstacles 0.6
uv run -q tools/cutout.py "$RAW/items.png" art/cut items --scale 0.6 --merge 22 >/dev/null
c() { cp "art/cut/$1.png" "art/game/$2.png"; }
for k in 0 1 2 3; do c hero-run-$k cat-run-$k; done
c hero-poses-0 cat-up; c hero-poses-1 cat-fly; c hero-poses-2 cat-fall; c hero-poses-3 cat-dead
c vehicles-0 box; c vehicles-1 fish; c vehicles-2 magnet; c vehicles-3 flame-0; c vehicles-4 flame-1; c vehicles-5 flame-2
c items-0 coin-0; c items-1 gem; c items-2 pod; c items-3 shield; c items-4 collar; c items-5 yarn; c items-6 sparkle
c obstacles-0 node; c obstacles-1 coil; c obstacles-2 cannon; c obstacles-3 vacuum; c obstacles-4 cucumber; c obstacles-5 hairball; c obstacles-6 hairball-s
rm -f art/game/coin-1.png art/game/coin-2.png
uv run -q tools/strips.py "$RAW"

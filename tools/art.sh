#!/usr/bin/env bash
# Prepara art/game dagli sprite ritagliati (art/cut) e dai fogli grezzi (art/raw). Rifallo dopo aver rigenerato un foglio.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p art/game art/cut
for x in cat-run cat-poses items obstacles; do uv run -q tools/cutout.py art/raw/$x.png art/cut $x --scale 0.5 --merge 6 >/dev/null; done
uv run -q tools/cutout.py art/raw/vehicles.png art/cut vehicles --scale 0.5 --merge 6 >/dev/null
c() { cp "art/cut/$1.png" "art/game/$2.png"; }
for k in 0 1 2 3; do c cat-run-$k cat-run-$k; done
c cat-poses-0 cat-up; c cat-poses-1 cat-fly; c cat-poses-2 cat-fall; c cat-poses-3 cat-dead
c vehicles-0 box; c vehicles-1 fish; c vehicles-2 magnet; c vehicles-3 flame-0; c vehicles-4 flame-1; c vehicles-5 flame-2
c items-0 coin-0; c items-1 coin-1; c items-2 coin-2; c items-3 gem; c items-4 pod; c items-5 collar; c items-6 yarn
c obstacles-0 node; c obstacles-1 coil; c obstacles-2 cannon; c obstacles-3 vacuum; c obstacles-4 cucumber; c obstacles-5 hairball; c obstacles-6 hairball-s
uv run -q tools/strips.py

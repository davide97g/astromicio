#!/usr/bin/env bash
# Copertina itch (630x500, con il logo) + 3 screenshot (960x720), audio muto. agent-browser sulla build locale.
# Uscita: itch/cover.png, itch/out/screenshots/*.png
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$PWD/itch/out/screenshots"
PORT=5209
SES=totem-turbo-shots
mkdir -p "$OUT"
bun run build >/dev/null
bunx serve dist -l $PORT >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null; agent-browser --session $SES close >/dev/null 2>&1 || true' EXIT
until curl -s -o /dev/null localhost:$PORT/; do sleep 0.5; done

ab() { agent-browser --session $SES "$@" >/dev/null; }
# vola tenendo il gatto intorno a una quota (in pixel logici), senza morire
fly() { ab eval "__am.god(); clearInterval(window.__f); window.__f=setInterval(()=>{window.dispatchEvent(new KeyboardEvent(__am.s.y>$1?'keydown':'keyup',{key:' '}))},30); 1"; }

# copertina: logo, gatto in grande, nebulosa
ab set viewport 630 500 1
ab open "http://localhost:$PORT/?cover"
sleep 2.5
ab screenshot "$PWD/itch/cover.png"

ab set viewport 960 720 1
ab open http://localhost:$PORT/
ab eval 'localStorage.clear(); localStorage.setItem("totem-turbo-muted","1"); 1'
ab open http://localhost:$PORT/
sleep 2
ab eval 'document.activeElement.blur(); 1'
ab screenshot "$OUT/01-titolo.png"

# luna di ghiaccio, raggi a tutto schermo che sparano
ab click '#skip'
ab eval '__am.go(1880); 1'
fly 250
sleep 4.5
ab eval '__am.beam(); 1'
sleep 2.05
ab screenshot "$OUT/02-luna.png"

# orlo del buco nero, a cavallo del razzo dell'iperspazio
ab eval '__am.go(2480); 1'
sleep 4
ab eval '__am.pod("warp"); 1'
sleep 1
ab screenshot "$OUT/03-iperspazio.png"
ls "$OUT"

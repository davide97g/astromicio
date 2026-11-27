#!/usr/bin/env bash
# Copertina itch (630x500, con il logo) + 3 screenshot (960x720), audio muto. agent-browser sulla build locale.
# Uscita: itch/cover.png, itch/out/screenshots/*.png
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$PWD/itch/out/screenshots"
mkdir -p "$OUT"
bun run build >/dev/null
bunx serve dist -l 5194 >/dev/null 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null; agent-browser --session jetpack close >/dev/null 2>&1 || true' EXIT
until curl -s -o /dev/null localhost:5194/; do sleep 0.5; done

ab() { agent-browser --session jetpack "$@" >/dev/null; }
# vola tenendo la Befana intorno a una quota (in pixel di gioco), senza morire
fly() { ab eval "__bt.god(); clearInterval(window.__f); window.__f=setInterval(()=>{window.dispatchEvent(new KeyboardEvent(__bt.s.y>$1?'keydown':'keyup',{key:' '}))},30); 1"; }

# copertina: logo, Befana in grande, tetti di Milano
ab set viewport 630 500
ab open "http://localhost:5194/?cover"
sleep 2.5
ab screenshot "$PWD/itch/cover.png"

ab set viewport 960 720
ab open http://localhost:5194/
ab eval 'localStorage.clear(); localStorage.setItem("befana-turbo-muted","1"); 1'
ab open http://localhost:5194/
sleep 2
ab eval 'document.activeElement.blur(); 1'
ab screenshot "$OUT/01-titolo.png"

# in volo su Firenze col sacco pieno
ab click '#skip'
ab eval '__bt.go(1220); __bt.sack(26); 1'
fly 120
sleep 4
ab screenshot "$OUT/02-firenze.png"

# Roma, in sella alla moka turbo
ab eval '__bt.go(1840); 1'
sleep 3
ab eval '__bt.mount("moka"); 1'
sleep 1
ab screenshot "$OUT/03-moka.png"
ls "$OUT"

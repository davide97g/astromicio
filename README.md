# Astromicio

Un gioco di "Videogiochi della mia infanzia" (dicembre 2026, un gioco al giorno). Endless flyer a un tasto ispirato a
Jetpack Joyride, ma suo: un gatto rosso in tuta spaziale, con un jetpack sulla schiena, attraversa cinque settori dello
spazio (orbita bassa, fascia degli asteroidi, nebulosa rosa, luna di ghiaccio, orlo del buco nero), che poi ricominciano
sempre più veloci.

- **Comandi**: tieni premuto (spazio, freccia su, mouse o dito ovunque sullo schermo) per salire, lascia per scendere. M audio (ricordato), P pausa.
- **Anelli d'oro**: passarci dentro alza il moltiplicatore dei cristalli (x2…x9), mancarne uno lo azzera.
  Punti = metri + cristalli x 5 x moltiplicatore + anelli + "per un pelo" + missioni + 100 a ogni settore.
- **Ostacoli**: barriere laser (ferme, a porta, a scala, rotanti), archi elettrici a intermittenza che si annunciano con le scintille,
  asteroidi alla deriva, sonde cacciatrici con l'avviso sul bordo, raggi a tutto schermo che si caricano prima di sparare.
- **Capsule**: bolla scudo (para un colpo), calamita, UFO (si guida a colpetti, para un colpo), razzo dell'iperspazio (velocità doppia, sfonda tutto).
- **Missioni**: tre a corsa, pescate a caso (cristalli, sfiorati, anelli di fila, metri senza toccare terra…), +250 l'una.
- Classifica condivisa della serie (`src/scores.ts`, nick facoltativo, pubblica anonima).

## Grafica

Dalla v09 la grafica è dipinta: fogli di sprite e panorami generati con Codex image_gen su fondo verde o magenta
(tema totem da v11: `art/raw-totem/gen.sh`, prompt nello script, riferimenti `concept/totem`), scontornati e ritagliati da
`tools/cutout.py`, raccolti in `art/game` da `tools/art.sh` (pavimento e soffitto ritagliati da `tools/strips.py`,
ripetuti specchiati). Il gioco ragiona in coordinate logiche (~480x270) e disegna su un buffer a piena risoluzione
con lo smussamento acceso (`src/art.ts`). Laser, archi, raggi ed esplosioni sono disegnati nel codice a strati
luminosi. Font Lilita One (OFL) in `art/game/lilita.woff2`. Musica ed effetti Web Audio in `src/audio.ts`.
I vecchi `src/sprite.ts` e il font bitmap di `src/pix.ts` restano nel repo ma il gioco non li usa più.

```sh
bun install
bun run build   # dist/
bun run dev     # build + http://localhost:5207
bun run check   # tsc
itch/shots.sh   # copertina itch/cover.png + screenshot in itch/out/screenshots (agent-browser)
```

Copertina: `http://localhost:5207/?cover` a 630x500. Pagina itch: `itch/page.md`, storia delle versioni: `VERSIONI.md`.
Il gioco è nato come Befana Turbo (v01–v04) ed è stato rifatto a tema spaziale da v05.

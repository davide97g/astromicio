# Totem Turbo

Un gioco di "Videogiochi della mia infanzia" (dicembre 2026, un gioco al giorno). Endless flyer a un tasto ispirato a
Jetpack Joyride, ma suo: un pezzo di totem chibi con gli occhi matti e un razzo sulla schiena attraversa cinque tappe
(canyon al tramonto, foresta dei pini, lago delle nebbie, montagne di neve, notte dell'aurora), che poi ricominciano
sempre più veloci. Nato come Befana Turbo (v01–v04), poi Astromicio col gatto astronauta (v05–v10), totem da v11.

- **Comandi**: tieni premuto (spazio, freccia su, mouse o dito ovunque sullo schermo) per salire, lascia per scendere. M audio (ricordato), P pausa.
- **Cerchi di piume**: passarci dentro alza il moltiplicatore dei gettoni (x2…x9), mancarne uno lo azzera.
  Punti = metri + gettoni x 5 x moltiplicatore + cerchi + "per un pelo" + missioni + 100 a ogni tappa.
- **Ostacoli**: fulmini tra teste di totem (fermi, a porta, a scala, rotanti), fulmini a intermittenza dai pali-totem che si
  annunciano con le scintille, pigne e massi alla deriva, totem con l'elica con l'avviso sul bordo, raggi a tutto schermo dai cannoni-totem.
- **Zucche**: cerchio di piume (para un colpo), calamita, canoa volante (si guida a colpetti, para un colpo), aquila del tuono (velocità doppia, sfonda tutto).
- **Missioni**: tre a corsa, pescate a caso (gettoni, sfiorati, cerchi di fila, metri senza toccare terra…), +250 l'una.
- Classifica condivisa della serie (`src/scores.ts`, gioco `totem-turbo`, nick facoltativo, mostrato in classifica).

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

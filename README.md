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

## Pixel art

Risoluzione logica alta, circa 480x270 (più alta o più larga a seconda dello schermo, in verticale ~390 di larghezza),
ingrandita di un fattore intero di pixel del dispositivo, senza smussature. Tavolozza fissa di 45 colori in `src/pix.ts`.
Gli sprite sono generati nel codice (`src/sprite.ts`): capsule e sfere ombreggiate con la luce in alto a sinistra e
quantizzate sulle rampe della tavolozza, contorno automatico, dettagli a mano. Sfondi in `src/bg.ts`: stelle su tre
strati, nebulose a rumore periodico retinate con Bayer, un astro per settore. Il font è un bitmap 5x7 disegnato a mano
(il form del nick usa Press Start 2P di Google Fonts). Musica (synth-chiptune originale in La minore, trasposta a ogni
settore) ed effetti, miagolio compreso, sono generati con Web Audio in `src/audio.ts`. Nessun asset esterno.

```sh
bun install
bun run build   # dist/
bun run dev     # build + http://localhost:5207
bun run check   # tsc
itch/shots.sh   # copertina itch/cover.png + screenshot in itch/out/screenshots (agent-browser)
```

Copertina: `http://localhost:5207/?cover` a 630x500. Pagina itch: `itch/page.md`, storia delle versioni: `VERSIONI.md`.
Il gioco è nato come Befana Turbo (v01–v04) ed è stato rifatto a tema spaziale da v05.

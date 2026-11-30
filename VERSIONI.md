# Versioni

Fino a v04 il gioco era Befana Turbo; da v05 è Astromicio (cartella e repo rinominati, `GAME` = `astromicio`).

Inizio lavori: 2026-11-27 15:54 (lettura dei giochi di riferimento, idea, setup).

| Versione | Commit | Inizio | Fine | Cosa cambia |
|---|---|---|---|---|
| v01 | c6da060 | 15:54 | 16:10 | Prima versione giocabile: scopa a reazione a un tasto, luminarie elettriche, razzi di capodanno, droni, caramelle nel sacco che pesa, consegne nei camini con moltiplicatore, moka turbo / panettone volante / zampogna magnetica, sei città da Milano alla Sicilia, musica e suoni Web Audio, classifica. |
| v02 | 3dfaf75 | 16:10 | 16:12 | Pause tra gli ostacoli a tempo (non in pixel), slalom giocabili ad alta velocità, telefono a schermo pieno con fascia di volo fissa, monumento di ogni città che entra all'arrivo, avvisi sul sacco pesante. |
| v03 | 5e8e02e | 16:12 | 16:14 | Copertina (`?cover`), sacco visibile sulla schiena, linee di velocità con la moka, popup che entrano nel telefono, schermata di fine centrata. |
| v04 | 07c7f28 | 16:14 | 16:20 | Befana che svolazza nel titolo, form del nick più compatto, testi touch sui telefoni, materiali itch (page.md, shots.sh, copertina, screenshot), README, test bot in locale. |
| v05 | 390a4f3 | 18:17 | 18:37 | Rifatto a tema spaziale: Astromicio, gatto astronauta col jetpack. Pixel art ad alta risoluzione (~480x270 logici, scala intera), tavolozza di 45 colori, sprite generati nel codice, font bitmap 5x7. Cinque settori (orbita, asteroidi, nebulosa, luna di ghiaccio, buco nero). Barriere laser, archi a intermittenza, asteroidi, sonde con avviso, raggi a tutto schermo. Anelli d'oro col moltiplicatore, bolla, calamita, UFO, iperspazio, tre missioni a corsa. Musica synth in La minore e miagolio Web Audio. |
| v06 | 1c7da82 | 18:37 | 18:50 | Pagina itch (IT + EN, tag, tema), itch.json e shots.sh sul nuovo progetto, copertina e screenshot spaziali, README. Settori preparati in anticipo (niente scatti al cambio), HUD lontano dal campo di contenimento, avviso delle sonde leggibile, telefono in verticale con la fascia di volo in basso. |
| v07 | ec48519 | 18:50 | 18:50 | Stazione orbitale più discreta sullo sfondo, vibrazione alla morte e quando scoppia la bolla. Provato con un bot e a mano su desktop, 1080p e telefono. |
| v09 | (questo commit) | 2026-11-30 21:20 | 2026-11-30 22:20 | Grafica rifatta "cicciottella" e calda con Codex image_gen (stile dei concept in `concept/`): gatto rosso in tuta col jetpack a scatoletta (corsa a 4 fotogrammi, volo, salita, caduta, KO), stazione spaziale con lampade e piastre a zampa, cinque panorami dipinti, monete-pesce, gemma-pesce, capsula con la zampa, collare d'oro col campanello al posto degli anelli, scatola di cartone volante (UFO), pesce-razzo (iperspazio), bolla con il gomitolo, puntatori laser, tiragraffi elettrici, cannoni laser, robot aspirapolvere, cetrioli spinosi e palle di pelo al posto degli asteroidi. Buffer a piena risoluzione con smussamento, laser/archi/raggi a strati luminosi, esplosioni cartoon, font Lilita One. Gioco e collisioni invariati. Pipeline: `art/raw/gen.sh` → `tools/art.sh` (scontorno `tools/cutout.py`, fasce `tools/strips.py`). |

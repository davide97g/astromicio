# Befana Turbo

Un gioco di "Videogiochi della mia infanzia" (dicembre 2026, un gioco al giorno). Endless flyer a un tasto ispirato a
Jetpack Joyride, ma suo: la Befana su una scopa a reazione attraversa l'Italia sopra i tetti, di notte, da Milano alla
Sicilia (Milano, Venezia, Firenze, Roma, Napoli, Sicilia, ognuna col suo monumento sullo sfondo).

- **Comandi**: tieni premuto (spazio, freccia su, mouse o dito ovunque sullo schermo) per salire, lascia per scendere. M audio (ricordato), P pausa.
- **Il colpo di scena**: le caramelle vanno nel sacco e il sacco pesa, la scopa sale sempre più a fatica. Si svuota solo
  passando basso sopra i camini con la calza: consegne di fila alzano il moltiplicatore (x1…x9), un camino saltato lo azzera.
  Punti = metri + caramelle consegnate x 10 x moltiplicatore + bonus "per un soffio".
- **Ostacoli**: luminarie in corto circuito (ferme, a scala, a porta, rotanti), razzi di capodanno con avviso, droni delle consegne rapide.
- **Pacchi regalo**: moka turbo (velocità doppia, invincibile, sfonda tutto), panettone volante (mongolfiera a colpetti, para un colpo), zampogna magnetica (calamita e bordone nella musica).
- Classifica condivisa della serie (`src/scores.ts`, nick facoltativo, pubblica anonima).

Tutto è disegnato nel codice: la Befana, la moka e il panettone sono pixel art in `src/sprite.ts`, sfondi e città in
`src/main.ts`. Musica (chiptune originale in Re maggiore con sonagli) ed effetti sono generati con Web Audio in
`src/audio.ts`. Nessun asset esterno tranne il font Press Start 2P di Google Fonts.

```sh
bun install
bun run build   # dist/
bun run dev     # build + http://localhost:5193
bun run check   # tsc
itch/shots.sh   # copertina itch/cover.png + screenshot in itch/out/screenshots (agent-browser)
```

Copertina: `http://localhost:5193/?cover` a 630x500. Pagina itch: `itch/page.md`, storia delle versioni: `VERSIONI.md`.

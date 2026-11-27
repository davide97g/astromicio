// La Befana in pixel art, disegnata carattere per carattere, di profilo verso destra, a cavallo della scopa.
// Legenda: K contorno, F fazzoletto, f fazzoletto in ombra, W capelli bianchi, S pelle, s pelle in ombra,
// E occhio, N nasone, C scialle, c scialle in ombra, P toppa, G gonna, g gonna in ombra, O scarpone,
// B manico, b manico in ombra, R saggina, r saggina in ombra, X verruca.

const PAL: Record<string, string> = {
  K: "#1b1024",
  F: "#d8343f",
  f: "#8f1f2c",
  W: "#e9e6f2",
  S: "#efbb93",
  s: "#c4876a",
  E: "#1b1024",
  N: "#f4a47e",
  X: "#7a4a3a",
  C: "#3d6b45",
  c: "#264a2e",
  P: "#f1c04a",
  G: "#5c4a7a",
  g: "#3f3258",
  O: "#3a2418",
  B: "#9a6533",
  b: "#5f3b1c",
  R: "#ecc75c",
  r: "#b48d2c",
};

// testa e busto: due versioni del lembo del fazzoletto che sventola dietro
const HEAD_A = [
  "..........KKKKK.........",
  "........KKFFFFFKK.......",
  ".......KFFFFFFFFFK......",
  "....KKKFFfFFFFFFFFK.....",
  "...KFFfFfFKKSSSSSFK.....",
  "....KKKFfKWSSSESSSKK....",
  "......KFfWWSSSSSSSNNK...",
  "......KFFWWSSSSXSSNNK...",
  ".......KFFWSSsKKSSKK....",
  "........KFFKSSSSSK......",
];
const HEAD_B = [
  "..........KKKKK.........",
  "........KKFFFFFKK.......",
  ".......KFFFFFFFFFK......",
  "......KFFfFFFFFFFFK.....",
  "..KKKKFfFFFKKSSSSFK.....",
  ".KFFfFFfKKWSSSESSSKK....",
  "..KKKKFfWWSSSSSSSSNNK...",
  "......KFFWWSSSSXSSNNK...",
  ".......KFFWSSsKKSSKK....",
  "........KFFKSSSSSK......",
];
const BODY = [
  ".......KCCFFKKKKKCK.....",
  "......KCCCCfFCCCCSSK....",
  ".....KCPPCCCCCCCKSSK....",
  "RRRrbbBBBBBBBBBBBBBBBBbK",
  "RRRRrKGGGGGGGGGGKBb.....",
  ".RrRrKGgGGPPGGGGK.......",
  "..rr..KGgGGGGGGGOOK.....",
  ".......KKKKKKKKOOOOK....",
  "...............KKKK.....",
];
// in caduta le gambe penzolano un po' più giù
const BODY_FALL = [
  ".......KCCFFKKKKKCK.....",
  "......KCCCCfFCCCCSSK....",
  ".....KCPPCCCCCCCKSSK....",
  "RRRrbbBBBBBBBBBBBBBBBBbK",
  "RRRRrKGGGGGGGGGGKBb.....",
  ".RrRrKGgGGPPGGGGK.......",
  "..rr..KGgGGGGGGGK.......",
  ".......KKKKKKKOOK.......",
  "..............OOOOK.....",
  "..............KKKK......",
];

export const FRAMES = {
  fly1: [...HEAD_A, ...BODY],
  fly2: [...HEAD_B, ...BODY],
  fall: [...HEAD_A, ...BODY_FALL],
};
export type FrameName = keyof typeof FRAMES;
export const SPRITE_W = 24;
export const SPRITE_H = 20;

function render(rows: string[], tint?: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = SPRITE_W;
  c.height = SPRITE_H;
  const g = c.getContext("2d")!;
  rows.forEach((row, y) => {
    for (let x = 0; x < SPRITE_W; x++) {
      const ch = row[x];
      if (!ch || ch === ".") continue;
      g.fillStyle = tint ?? PAL[ch];
      g.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

export function buildSprites() {
  const out = {} as Record<FrameName, HTMLCanvasElement>;
  const white = {} as Record<FrameName, HTMLCanvasElement>;
  for (const k of Object.keys(FRAMES) as FrameName[]) {
    out[k] = render(FRAMES[k]);
    white[k] = render(FRAMES[k], "#ffffff");
  }
  return { normal: out, white };
}

// Moka: profilo ottagonale disegnato riga per riga, con tre facce (luce, centro, ombra).
export function buildMoka(): HTMLCanvasElement {
  const W = 20;
  const H = 26;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  // mezza larghezza per riga (corpo centrato in x=10)
  const half = [2, 2, 5, 6, 6, 6, 5, 5, 5, 4, 4, 4, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 7, 7, 7, 6];
  for (let y = 0; y < H; y++) {
    const h = half[y];
    const x0 = 10 - h;
    const w = h * 2;
    g.fillStyle = "#1b1024";
    g.fillRect(x0 - 1, y, w + 2, 1);
    if (y === 0 || y === H - 1) continue;
    g.fillStyle = "#e6e8f0";
    g.fillRect(x0, y, Math.ceil(w * 0.3), 1);
    g.fillStyle = "#a9adbd";
    g.fillRect(x0 + Math.ceil(w * 0.3), y, Math.ceil(w * 0.4), 1);
    g.fillStyle = "#6b6f80";
    g.fillRect(x0 + Math.ceil(w * 0.7), y, w - Math.ceil(w * 0.7), 1);
  }
  // pomello nero e manico
  g.fillStyle = "#1b1024";
  g.fillRect(8, 0, 4, 2);
  g.fillRect(2, 4, 2, 9);
  g.fillRect(1, 5, 2, 7);
  // beccuccio
  g.fillRect(15, 3, 3, 2);
  g.fillRect(17, 2, 2, 2);
  // giunto a vite
  g.fillStyle = "#4a4d5c";
  g.fillRect(6, 13, 8, 1);
  return c;
}

// Panettone-mongolfiera: cupola dorata con uvetta, carta a fasce, cesto di vimini.
export function buildPanettone(): HTMLCanvasElement {
  const W = 30;
  const H = 34;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const cx = 15;
  // cupola
  for (let y = 0; y < 12; y++) {
    const h = Math.round(Math.sqrt(1 - Math.pow((12 - y) / 12.5, 2)) * 14);
    g.fillStyle = "#1b1024";
    g.fillRect(cx - h - 1, y, h * 2 + 2, 1);
    g.fillStyle = y < 3 ? "#7a3b14" : "#a8561f";
    g.fillRect(cx - h, y, h * 2, 1);
    g.fillStyle = "#c87830";
    g.fillRect(cx - h + 2, y, Math.max(0, Math.floor(h * 0.6)), 1);
  }
  // crosta: taglio a croce e uvetta
  g.fillStyle = "#f0c069";
  g.fillRect(cx - 5, 4, 10, 1);
  g.fillRect(cx, 1, 1, 6);
  g.fillStyle = "#3a1630";
  for (const [x, y] of [[6, 8], [10, 6], [19, 7], [23, 9], [14, 10], [8, 11], [21, 11]]) g.fillRect(x, y, 2, 1);
  // pasta gialla che esce sopra la carta
  g.fillStyle = "#f3cf6a";
  g.fillRect(2, 12, 26, 2);
  // carta a fasce
  for (let y = 14; y < 22; y++) {
    g.fillStyle = "#1b1024";
    g.fillRect(2, y, 26, 1);
    for (let x = 3; x < 27; x++) {
      g.fillStyle = (x + (y > 17 ? 2 : 0)) % 4 < 2 ? "#3e5aa8" : "#e9e6f2";
      if (y === 17 || y === 18) g.fillStyle = "#d8343f";
      g.fillRect(x, y, 1, 1);
    }
  }
  g.fillStyle = "#1b1024";
  g.fillRect(2, 22, 26, 1);
  // corde
  g.fillStyle = "#c9b48a";
  for (let y = 23; y < 28; y++) {
    g.fillRect(6 + Math.floor((y - 23) * 0.6), y, 1, 1);
    g.fillRect(23 - Math.floor((y - 23) * 0.6), y, 1, 1);
  }
  // cesto
  g.fillStyle = "#1b1024";
  g.fillRect(8, 28, 14, 6);
  for (let y = 29; y < 33; y++)
    for (let x = 9; x < 21; x++) {
      g.fillStyle = (x + y) % 3 === 0 ? "#7a4a20" : "#b07a3a";
      g.fillRect(x, y, 1, 1);
    }
  return c;
}

// Kit di pixel art: tavolozza fissa, griglie di pixel con primitive ombreggiate (capsule e sfere
// illuminate da in alto a sinistra, quantizzate sulle rampe della tavolozza), contorno automatico,
// retinatura Bayer e un font bitmap 5x7 disegnato a mano. Niente antialiasing da nessuna parte.

// ---------- tavolozza: 45 colori ----------
export const C = {
  // spazio profondo
  VOID: "#05040c", S1: "#0c0a1c", S2: "#15122e", S3: "#201b44", S4: "#2e285e", S5: "#403a7c", S6: "#5a56a0",
  // nebulosa
  M1: "#3a1650", M2: "#62206e", M3: "#962c86", M4: "#cc4a9a", M5: "#f07ab8", M6: "#ffc0dc",
  // ciano
  T1: "#0c3340", T2: "#11606a", T3: "#1a9a98", T4: "#36d0c0", T5: "#9cf6e8",
  // blu
  B1: "#1a2c70", B2: "#2c56b8", B3: "#4a8ef0", B4: "#96c8ff",
  // metallo
  G1: "#23263a", G2: "#383c54", G3: "#555b76", G4: "#7c84a0", G5: "#a8b0c8", G6: "#d2d8ea", W: "#f6f8ff",
  // fuoco
  F1: "#3c1210", F2: "#7a1c1c", F3: "#c0302a", F4: "#ee6028", F5: "#ffa040", F6: "#ffd65c", F7: "#fff4b4",
  // verde
  N1: "#1c4430", N2: "#2e8040", N3: "#5cc048", N4: "#b4ec6c",
  // roccia
  R1: "#2a1c1c", R2: "#4a302a", R3: "#6e4a3a", R4: "#96705a", R5: "#c09a7a",
} as const;
export type Col = string;
export const OUTLINE = C.S1;

// rampe dal più scuro al più chiaro
export const RAMP = {
  fur: [C.F2, C.F3, C.F4, C.F5, C.F6],
  suit: [C.G3, C.G4, C.G5, C.G6, C.W],
  metal: [C.G1, C.G2, C.G3, C.G4, C.G5],
  dark: [C.S1, C.G1, C.G2, C.G3],
  red: [C.F1, C.F2, C.F3, C.F4],
  fire: [C.F3, C.F4, C.F5, C.F6, C.F7],
  cyan: [C.T1, C.T2, C.T3, C.T4, C.T5],
  blue: [C.B1, C.B2, C.B3, C.B4],
  pink: [C.M2, C.M3, C.M4, C.M5, C.M6],
  rock: [C.R1, C.R2, C.R3, C.R4, C.R5],
  green: [C.N1, C.N2, C.N3, C.N4],
  ice: [C.B1, C.B2, C.B3, C.B4, C.W],
  gold: [C.R3, C.F5, C.F6, C.F7],
} as const;

function hexToU32(h: string) {
  const n = parseInt(h.slice(1), 16);
  // ImageData little endian: ABGR
  return (0xff << 24) | ((n & 0xff) << 16) | (n & 0xff00) | ((n >> 16) & 0xff);
}
const u32 = new Map<string, number>();
export function cu(h: string) {
  let v = u32.get(h);
  if (v === undefined) u32.set(h, (v = hexToU32(h) >>> 0));
  return v;
}

// ---------- retinatura ----------
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// ---------- griglia ----------
const LIGHT = (() => {
  const l = [-0.55, -0.65, 0.52];
  const m = Math.hypot(l[0], l[1], l[2]);
  return l.map((v) => v / m);
})();

export class Pix {
  d: Uint32Array;
  constructor(public w: number, public h: number) {
    this.d = new Uint32Array(w * h);
  }
  get(x: number, y: number) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[y * this.w + x];
  }
  set(x: number, y: number, c: Col | number) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.d[y * this.w + x] = typeof c === "number" ? c : cu(c);
  }
  rect(x: number, y: number, w: number, h: number, c: Col) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Col) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) {
        e += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        e += dx;
        y0 += sy;
      }
    }
  }
  // capsula (segmento con raggio, anche rastremato), ombreggiata come un cilindro con le punte tonde
  capsule(ax: number, ay: number, bx: number, by: number, r: number, ramp: readonly Col[], o: { r2?: number; rim?: Col; flat?: boolean; bias?: number } = {}) {
    const r2 = o.r2 ?? r;
    const minX = Math.floor(Math.min(ax - r, bx - r2)) - 1;
    const maxX = Math.ceil(Math.max(ax + r, bx + r2)) + 1;
    const minY = Math.floor(Math.min(ay - r, by - r2)) - 1;
    const maxY = Math.ceil(Math.max(ay + r, by + r2)) + 1;
    const dx = bx - ax;
    const dy = by - ay;
    const L2 = dx * dx + dy * dy || 1;
    const inside = (px: number, py: number) => {
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const rr = r + (r2 - r) * t;
      const ex = px - cx;
      const ey = py - cy;
      const d = Math.hypot(ex, ey);
      return d <= rr ? { ex, ey, rr, d } : null;
    };
    const bias = o.bias ?? 0;
    for (let y = minY; y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        const p = inside(x + 0.5, y + 0.5);
        if (!p) continue;
        let col: Col;
        if (o.rim && (!inside(x + 1.5, y + 0.5) || !inside(x - 0.5, y + 0.5) || !inside(x + 0.5, y + 1.5) || !inside(x + 0.5, y - 0.5))) col = o.rim;
        else if (o.flat) col = ramp[Math.min(ramp.length - 1, 1)];
        else {
          const nx = p.ex / Math.max(p.rr, 0.5);
          const ny = p.ey / Math.max(p.rr, 0.5);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          const lam = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2];
          const v = Math.max(0, Math.min(0.999, lam * 0.85 + 0.2 + bias));
          col = ramp[Math.floor(v * ramp.length)];
        }
        this.set(x, y, col);
      }
  }
  ball(cx: number, cy: number, r: number, ramp: readonly Col[], o: { rim?: Col; bias?: number } = {}) {
    this.capsule(cx, cy, cx, cy, r, ramp, o);
  }
  // rettangolo con smusso: luce in alto a sinistra, ombra in basso a destra
  box(x: number, y: number, w: number, h: number, ramp: readonly Col[], round = 1) {
    const n = ramp.length;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const corner = round && (i === 0 || i === w - 1) && (j === 0 || j === h - 1);
        if (corner) continue;
        let k = n - 2;
        if (j === 0 || i === 0) k = n - 1;
        if (j === h - 1 || i === w - 1) k = 0;
        else if (j >= h - 2 || i >= w - 2) k = Math.max(0, n - 3);
        this.set(x + i, y + j, ramp[Math.max(0, k)]);
      }
  }
  // contorno: ogni pixel vuoto accanto a uno pieno
  outline(c: Col = OUTLINE, diag = false) {
    const v = cu(c);
    const out: number[] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.get(x, y)) continue;
        if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1) || (diag && (this.get(x - 1, y - 1) || this.get(x + 1, y - 1) || this.get(x - 1, y + 1) || this.get(x + 1, y + 1))))
          out.push(y * this.w + x);
      }
    for (const i of out) this.d[i] = v;
    return this;
  }
  replace(from: Col, to: Col | 0) {
    const a = cu(from);
    const b = to === 0 ? 0 : cu(to);
    for (let i = 0; i < this.d.length; i++) if (this.d[i] === a) this.d[i] = b;
    return this;
  }
  blit(src: Pix, ox: number, oy: number) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const v = src.d[y * src.w + x];
        if (v) this.set(ox + x, oy + y, v);
      }
  }
  // tutto bianco (lampo quando colpito)
  silhouette(c: Col) {
    const p = new Pix(this.w, this.h);
    const v = cu(c);
    for (let i = 0; i < this.d.length; i++) p.d[i] = this.d[i] ? v : 0;
    return p;
  }
  canvas(): HTMLCanvasElement {
    const cv = document.createElement("canvas");
    cv.width = this.w;
    cv.height = this.h;
    const x = cv.getContext("2d")!;
    const im = x.createImageData(this.w, this.h);
    new Uint32Array(im.data.buffer).set(this.d);
    x.putImageData(im, 0, 0);
    return cv;
  }
}

// mappa di caratteri → Pix (per i dettagli piccoli fatti a mano)
export function fromMap(rows: string[], legend: Record<string, Col>) {
  const p = new Pix(rows[0].length, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => legend[ch] && p.set(x, y, legend[ch])));
  return p;
}

// velo di un colore: era un retino a scacchi, dalla v09 (grafica dipinta) è trasparenza vera
const pats = new Map<string, string>();
export function checker(_g: CanvasRenderingContext2D, c: Col, density: 1 | 2 | 3 = 2) {
  const k = `${c}${density}`;
  let p = pats.get(k);
  if (!p) {
    const n = parseInt(c.slice(1), 16);
    p = `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${[0, 0.28, 0.5, 0.78][density]})`;
    pats.set(k, p);
  }
  return p;
}

// ---------- font vettoriale (v09): Lilita One, caricato da art/lilita.woff2 ----------
export const FONT = '"Lilita One", "Arial Rounded MT Bold", sans-serif';
export const fontPx = (scale = 1) => 10 * scale;
const mctx = document.createElement("canvas").getContext("2d")!;
export function vWidth(s: string, scale = 1) {
  mctx.font = `${fontPx(scale)}px ${FONT}`;
  return Math.ceil(mctx.measureText(s).width);
}

// ---------- font bitmap 5x7 (larghezza variabile) ----------
const GLYPHS: Record<string, string[]> = {
  A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
  C: [".###.", "#...#", "#....", "#....", "#....", "#...#", ".###."],
  D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
  E: ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
  F: ["#####", "#....", "#....", "####.", "#....", "#....", "#...."],
  G: [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".####"],
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  I: ["###", ".#.", ".#.", ".#.", ".#.", ".#.", "###"],
  J: ["..###", "...#.", "...#.", "...#.", "#..#.", "#..#.", ".##.."],
  K: ["#...#", "#..#.", "#.#..", "##...", "#.#..", "#..#.", "#...#"],
  L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
  M: ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
  Q: [".###.", "#...#", "#...#", "#...#", "#.#.#", "#..#.", ".##.#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  S: [".####", "#....", "#....", ".###.", "....#", "....#", "####."],
  T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
  U: ["#...#", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  V: ["#...#", "#...#", "#...#", "#...#", "#...#", ".#.#.", "..#.."],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  X: ["#...#", "#...#", ".#.#.", "..#..", ".#.#.", "#...#", "#...#"],
  Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
  Z: ["#####", "....#", "...#.", "..#..", ".#...", "#....", "#####"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "1": [".#.", "##.", ".#.", ".#.", ".#.", ".#.", "###"],
  "2": [".###.", "#...#", "....#", "...#.", "..#..", ".#...", "#####"],
  "3": ["#####", "...#.", "..#..", "...#.", "....#", "#...#", ".###."],
  "4": ["...#.", "..##.", ".#.#.", "#..#.", "#####", "...#.", "...#."],
  "5": ["#####", "#....", "####.", "....#", "....#", "#...#", ".###."],
  "6": ["..##.", ".#...", "#....", "####.", "#...#", "#...#", ".###."],
  "7": ["#####", "....#", "...#.", "..#..", ".#...", ".#...", ".#..."],
  "8": [".###.", "#...#", "#...#", ".###.", "#...#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
  " ": ["...", "...", "...", "...", "...", "...", "..."],
  ".": [".", ".", ".", ".", ".", ".", "#"],
  ",": ["..", "..", "..", "..", "..", ".#", "#."],
  "!": ["#", "#", "#", "#", "#", ".", "#"],
  "?": [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."],
  ":": [".", ".", "#", ".", ".", "#", "."],
  "-": ["....", "....", "....", "####", "....", "....", "...."],
  "+": [".....", "..#..", "..#..", "#####", "..#..", "..#..", "....."],
  "/": ["....#", "...#.", "...#.", "..#..", ".#...", ".#...", "#...."],
  "'": ["#", "#", ".", ".", ".", ".", "."],
  "#": [".#.#.", "#####", ".#.#.", ".#.#.", "#####", ".#.#.", "....."],
  "=": [".....", ".....", "#####", ".....", "#####", ".....", "....."],
  "(": [".#", "#.", "#.", "#.", "#.", "#.", ".#"],
  ")": ["#.", ".#", ".#", ".#", ".#", ".#", "#."],
  ">": ["#...", ".#..", "..#.", "...#", "..#.", ".#..", "#..."],
  "<": ["...#", "..#.", ".#..", "#...", ".#..", "..#.", "...#"],
  "%": ["##..#", "##.#.", "...#.", "..#..", ".#...", ".#.##", "#..##"],
  "~": [".....", "....#", "...#.", "#..#.", ".##..", ".#...", "....."], // spunta
  "*": [".....", "..#..", "#.#.#", ".###.", "#.#.#", "..#..", "....."],
};
const ACC: Record<string, string> = { À: "A", È: "E", É: "E", Ì: "I", Ò: "O", Ù: "U" };
export function glyphOf(ch: string) {
  const u = ch.toUpperCase();
  return GLYPHS[ACC[u] ?? u] ?? GLYPHS["?"];
}
export function textWidth(s: string, scale = 1) {
  return vWidth(s, scale);
}
export function pixTextWidth(s: string, scale = 1) {
  let w = 0;
  for (const ch of s) w += (glyphOf(ch)[0].length + 1) * scale;
  return Math.max(0, w - scale);
}

type TextOpts = { scale?: number; outline?: Col | null; shadow?: Col | null; rows?: Col[] };
const textCache = new Map<string, HTMLCanvasElement>();
// Testo pronto in un canvas: contorno di un pixel (scalato) e ombra sotto, colori per riga (per i loghi)
export function textCanvas(s: string, color: Col, o: TextOpts = {}) {
  const scale = o.scale ?? 1;
  const outline = o.outline === undefined ? OUTLINE : o.outline;
  const shadow = o.shadow === undefined ? null : o.shadow;
  const key = `${s}|${color}|${scale}|${outline}|${shadow}|${o.rows?.join(",") ?? ""}`;
  let cv = textCache.get(key);
  if (cv) return cv;
  const pad = outline ? scale : 0;
  const w = pixTextWidth(s, scale) + pad * 2;
  const h = 7 * scale + pad * 2 + (shadow ? 2 * scale : 0);
  cv = document.createElement("canvas");
  cv.width = Math.max(1, w);
  cv.height = h;
  const g = cv.getContext("2d")!;
  const paint = (ox: number, oy: number, col: Col | null, rows?: Col[]) => {
    let x = pad + ox;
    for (const ch of s) {
      const gl = glyphOf(ch);
      for (let j = 0; j < 7; j++) {
        g.fillStyle = rows ? rows[Math.min(rows.length - 1, j)] : col!;
        const row = gl[j];
        for (let i = 0; i < row.length; i++) if (row[i] === "#") g.fillRect(x + i * scale, pad + oy + j * scale, scale, scale);
      }
      x += (gl[0].length + 1) * scale;
    }
  };
  if (shadow) {
    for (const [dx, dy] of [[-1, 1], [0, 1], [1, 1], [-1, 2], [0, 2], [1, 2]]) paint(dx * scale, dy * scale, shadow);
  }
  if (outline) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) paint(dx * scale, dy * scale, outline);
  paint(0, 0, color, o.rows);
  if (textCache.size > 500) textCache.clear();
  textCache.set(key, cv);
  return cv;
}

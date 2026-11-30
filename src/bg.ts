// Sfondi dei cinque settori: cielo retinato, tre strati di stelle, nebulosa a rumore periodico
// retinata con Bayer, un astro lontano per settore, strutture a media distanza e il suolo.
// Tutto prerenderizzato su canvas (una volta per misura dello schermo) e fatto scorrere in parallasse.
import { bayer, C, checker, Pix, RAMP } from "./pix";
function hash2(x: number, y: number, s = 0) {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

export type Biome = {
  name: string;
  sky: [string, string, string]; // alto, medio, basso
  neb: string[]; // colori della nebulosa dal più tenue
  nebAmt: number; // quanta nebulosa (0..1)
  line: string; // colore del campo di contenimento
};
export const BIOMES: Biome[] = [
  { name: "CANYON AL TRAMONTO", sky: [C.VOID, C.S2, C.B1], neb: [C.S3, C.S4, C.B1], nebAmt: 0.35, line: C.T3 },
  { name: "FORESTA DEI PINI", sky: [C.VOID, C.S1, C.R1], neb: [C.R1, C.R2, C.S4], nebAmt: 0.4, line: C.F5 },
  { name: "LAGO DELLE NEBBIE", sky: [C.S1, C.M1, C.S3], neb: [C.M1, C.M2, C.M3, C.M4], nebAmt: 0.72, line: C.M5 },
  { name: "MONTAGNE DI NEVE", sky: [C.VOID, C.S2, C.S4], neb: [C.S3, C.B1, C.B2], nebAmt: 0.4, line: C.B4 },
  { name: "NOTTE DELL'AURORA", sky: [C.VOID, C.VOID, C.S2], neb: [C.S2, C.F1, C.F2, C.M2], nebAmt: 0.55, line: C.F4 },
];

let VW = 480;
let VH = 270;
let CEIL = 22;
let FLOOR = 244;
const cache = new Map<string, HTMLCanvasElement>();
export function setBgDims(w: number, h: number, ceil: number, floor: number) {
  if (w === VW && h === VH && ceil === CEIL && floor === FLOOR && cache.size) return;
  VW = w;
  VH = h;
  CEIL = ceil;
  FLOOR = floor;
  cache.clear();
}
function cached(key: string, make: () => HTMLCanvasElement) {
  let c = cache.get(key);
  if (!c) cache.set(key, (c = make()));
  return c;
}

// rumore periodico in x (le nebulose si ripetono senza cucitura)
function pnoise(x: number, y: number, per: number, s: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const h = (a: number, b: number) => hash2(((a % per) + per) % per, b, s);
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x: number, y: number, per: number, s: number) {
  let t = 0;
  let amp = 0.5;
  let f = 1;
  for (let o = 0; o < 4; o++) {
    t += amp * pnoise(x * f, y * f, per * f, s + o * 13);
    amp *= 0.5;
    f *= 2;
  }
  return t;
}

// ---------- cielo ----------
function skyTile(b: Biome) {
  const p = new Pix(16, VH);
  for (let y = 0; y < VH; y++) {
    const t = y / VH;
    for (let x = 0; x < 16; x++) {
      const k = t * 2 + (bayer(x, y) - 0.5) * 0.5;
      p.set(x, y, b.sky[Math.max(0, Math.min(2, Math.round(k)))]);
    }
  }
  return p.canvas();
}

// ---------- stelle ----------
const STAR_W = 512;
function starLayer(layer: number) {
  const p = new Pix(STAR_W, VH);
  const n = [90, 45, 18][layer] * (VH / 270);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(hash2(i, layer, 1) * STAR_W);
    const y = Math.floor(hash2(i, layer, 2) * VH);
    const r = hash2(i, layer, 3);
    if (layer === 0) p.set(x, y, r < 0.6 ? C.S5 : C.S6);
    else if (layer === 1) {
      p.set(x, y, r < 0.5 ? C.G4 : C.B4);
      if (r > 0.85) p.set(x + 1, y, C.S5);
    } else {
      // stelle grandi a croce
      const col = r < 0.4 ? C.W : r < 0.7 ? C.B4 : C.F7;
      p.set(x, y, col);
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.set(x + dx, y + dy, r < 0.4 ? C.G5 : C.S6);
      if (r > 0.8) for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) p.set(x + dx, y + dy, C.S5);
    }
  }
  return p.canvas();
}

// ---------- nebulosa ----------
const NEB_W = 640;
function nebLayer(b: Biome, bi: number) {
  const p = new Pix(NEB_W, VH);
  const per = 6; // celle intere per tile: nessuna cucitura
  const sc = per / NEB_W;
  const cols = b.neb;
  for (let y = 0; y < VH; y++)
    for (let x = 0; x < NEB_W; x++) {
      let v = fbm(x * sc, y * sc * 1.4, per, bi * 7 + 1);
      // bande diagonali: le nebulose stanno a strisce, non dappertutto
      v += Math.sin((x / NEB_W) * Math.PI * 2 * 2 + y * 0.012 + bi) * 0.08;
      v = (v - (1 - b.nebAmt) * 0.62) * 2.4 + (bayer(x, y) - 0.5) * 0.28;
      if (v < 0.25) continue;
      const k = Math.min(cols.length - 1, Math.floor((v - 0.25) * cols.length * 0.9));
      p.set(x, y, cols[k]);
    }
  return p.canvas();
}

// ---------- astri lontani ----------
function planet(): HTMLCanvasElement {
  // un pianeta oceanico enorme che sorge dal basso
  const W = 620;
  const H = 120;
  const p = new Pix(W, H);
  const R = 520;
  const cx = W / 2;
  const cy = R + 30;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const dit = bayer(x, y);
      if (d > R) {
        // atmosfera retinata
        const a = d - R;
        if (a < 2) p.set(x, y, C.B4);
        else if (a < 6 && dit < (6 - a) / 5) p.set(x, y, C.B3);
        else if (a < 16 && dit < (16 - a) / 30) p.set(x, y, C.B2);
        continue;
      }
      const depth = R - d;
      const lx = (dx / W) * 2; // luce da sinistra
      let shade = 0.55 - lx * 0.6 - Math.min(1, depth / 90) * 0.25 + (dit - 0.5) * 0.3;
      const land = fbm(x / 70, y / 26, 999, 5);
      const cloud = fbm(x / 40 + 3, y / 12, 999, 9);
      let col: string;
      if (cloud > 0.62 && shade > 0.3) col = shade > 0.65 ? C.W : C.G5;
      else if (land > 0.55) col = shade > 0.7 ? C.N3 : shade > 0.45 ? C.N2 : C.N1;
      else col = shade > 0.75 ? C.B3 : shade > 0.45 ? C.B2 : shade > 0.2 ? C.B1 : C.S3;
      if (depth < 1.5) col = C.B4;
      p.set(x, y, col);
      shade = 0;
    }
  return p.canvas();
}
function sun(): HTMLCanvasElement {
  const S = 120;
  const p = new Pix(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, y + 0.5 - S / 2);
      const t = bayer(x, y);
      if (d < 22) p.set(x, y, d < 15 ? C.W : d < 19 ? C.F7 : C.F6);
      else if (d < 28 && t < (28 - d) / 6) p.set(x, y, C.F5);
      else if (d < 40 && t < (40 - d) / 24) p.set(x, y, C.F4);
      else if (d < 58 && t < (58 - d) / 90) p.set(x, y, C.F3);
    }
  return p.canvas();
}
function cluster(): HTMLCanvasElement {
  const S = 160;
  const p = new Pix(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - S / 2, (y + 0.5 - S / 2) * 1.4);
      const t = bayer(x, y);
      if (d < 70 && t < (70 - d) / 160) p.set(x, y, d < 30 ? C.M5 : C.M4);
    }
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 4) * Math.PI * 2;
    const r = Math.pow(hash2(i, 5), 1.6) * 60;
    const x = Math.round(S / 2 + Math.cos(a) * r);
    const y = Math.round(S / 2 + Math.sin(a) * r * 0.7);
    const big = hash2(i, 6) > 0.7;
    p.set(x, y, C.W);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) p.set(x + dx, y + dy, big ? C.M6 : C.M5);
    if (big) for (let k = 2; k < 5; k++) for (const [dx, dy] of [[-k, 0], [k, 0], [0, -k], [0, k]]) p.set(x + dx, y + dy, k < 4 ? C.M5 : C.M4);
  }
  return p.canvas();
}
function giant(): HTMLCanvasElement {
  const W = 220;
  const H = 140;
  const p = new Pix(W, H);
  const cx = 110;
  const cy = 70;
  const R = 46;
  const ringIn = (x: number, y: number) => {
    const u = (x - cx) / 100;
    const v = (y - cy + (x - cx) * 0.18) / 15;
    const d = Math.hypot(u, v);
    return d < 1 && d > 0.62 ? d : 0;
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const r = ringIn(x + 0.5, y + 0.5);
      const behind = dy + dx * 0.18 < 0; // metà dell'anello dietro il pianeta
      if (d < R && !(r && !behind)) {
        const nx = dx / R;
        const ny = dy / R;
        const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
        const lam = -nx * 0.6 - ny * 0.3 + nz * 0.6 + (bayer(x, y) - 0.5) * 0.3;
        const band = Math.sin((dy + dx * 0.18) * 0.32 + Math.sin(dx * 0.05) * 1.4);
        const ramp = band > 0.3 ? [C.S3, C.R2, C.R3, C.R4, C.R5] : [C.S3, C.R1, C.R2, C.R3, C.F5];
        p.set(x, y, ramp[Math.max(0, Math.min(4, Math.floor((lam + 0.1) * 4)))]);
      } else if (r) {
        const t = (r - 0.62) / 0.38;
        p.set(x, y, t < 0.15 || (t > 0.55 && t < 0.62) ? C.S5 : t < 0.5 ? C.G5 : C.G4);
        if (d < R + 3 && behind) p.set(x, y, C.S2);
      }
    }
  return p.canvas();
}
function blackHole(): HTMLCanvasElement {
  const W = 260;
  const H = 150;
  const p = new Pix(W, H);
  const cx = 130;
  const cy = 75;
  const R = 24;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx, dy);
      const t = bayer(x, y);
      // disco di accrescimento visto di taglio e la sua immagine curvata sopra
      const disk = Math.hypot(dx / 118, dy / 13);
      const arc = Math.hypot(dx / 40, (dy + 4) / 36);
      const ramp = [C.F2, C.F3, C.F4, C.F5, C.F6, C.F7];
      if (d < R) {
        if (disk < 1 && dy > 0) p.set(x, y, ramp[Math.min(5, Math.floor((1 - disk) * 7 + t))]);
        else p.set(x, y, d > R - 1.5 ? C.F7 : C.VOID);
        continue;
      }
      if (disk < 1) {
        p.set(x, y, ramp[Math.min(5, Math.floor((1 - disk) * 6.5 + t * 1.2))]);
        continue;
      }
      if (arc < 1 && arc > 0.72 && dy < 2) {
        p.set(x, y, ramp[Math.min(5, Math.floor((1 - Math.abs(arc - 0.86) / 0.14) * 5 + t))]);
        continue;
      }
      if (d < R + 30 && t < (R + 30 - d) / 120) p.set(x, y, C.F2);
    }
  return p.canvas();
}
const FAR = [planet, sun, cluster, giant, blackHole];

// ---------- strutture a media distanza (tile 640) ----------
const MID_W = 640;
function midLayer(bi: number) {
  const p = new Pix(MID_W, VH);
  const top = CEIL;
  const bot = FLOOR;
  const H = bot - top;
  const R = (i: number, k: number) => hash2(i, k, bi * 31 + 3);
  const wrap = (x: number) => ((x % MID_W) + MID_W) % MID_W;
  if (bi === 0) {
    // stazione: moduli cilindrici, tralicci, pannelli solari
    const dark = [C.S1, C.S2, C.S3, C.S4];
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(i * 160 + R(i, 1) * 60);
      const y = Math.floor(top + H * (0.2 + R(i, 2) * 0.55));
      const len = 70 + Math.floor(R(i, 3) * 50);
      // traliccio verticale che li tiene
      for (let yy = top - 40; yy < bot; yy++) {
        p.set(x + 10, yy, C.S3);
        p.set(x + 16, yy, C.S3);
        if ((yy - top) % 8 === 0) for (let k = 0; k < 7; k++) p.set(x + 10 + k, yy, C.S3);
        if ((yy - top) % 8 < 7) p.set(x + 10 + ((yy - top) % 8), yy, C.S2);
      }
      p.capsule(x, y, x + len, y, 9, dark);
      for (let k = 0; k < len; k += 6) {
        p.set(x + k, y - 1, R(i * 9 + k, 4) > 0.7 ? C.F5 : C.S4);
        p.set(x + k, y, C.S2);
      }
      p.rect(x + len / 2 - 1, y - 9, 2, 18, C.S2);
      // pannelli solari
      const px = x + len + 4;
      for (let k = 0; k < 2; k++) {
        const py = y - 22 + k * 26;
        for (let a = 0; a < 30; a++)
          for (let b2 = 0; b2 < 18; b2++) {
            const edge = a % 6 === 0 || b2 % 6 === 0;
            p.set(wrap(px + a), py + b2, edge ? C.S4 : (a + b2) % 2 ? C.B1 : C.S3);
          }
      }
      p.rect(px - 4, y - 1, 4, 2, C.S4);
    }
  } else if (bi === 1 || bi === 4) {
    // massi o rottami che galleggiano lontani
    for (let i = 0; i < 9; i++) {
      const x = Math.floor((i / 9) * MID_W + R(i, 1) * 40);
      const y = Math.floor(top + H * (0.05 + R(i, 2) * 0.9));
      const r = 8 + R(i, 3) * 18;
      if (bi === 1) {
        for (let yy = -r * 1.4; yy < r * 1.4; yy++)
          for (let xx = -r * 1.4; xx < r * 1.4; xx++) {
            const a = Math.atan2(yy, xx);
            const rr = r * (1 + 0.15 * Math.sin(3 * a + i) + 0.08 * Math.sin(7 * a + i * 2));
            const d = Math.hypot(xx, yy);
            if (d > rr) continue;
            const lam = (-xx - yy) / rr * 0.5 + 0.35 + (bayer(xx + 64, yy + 64) - 0.5) * 0.3;
            p.set(wrap(x + xx), y + yy, lam > 0.6 ? C.R2 : lam > 0.25 ? C.R1 : C.S2);
          }
      } else {
        // pannelli contorti
        const a = R(i, 5) * Math.PI;
        const w = r * 1.6;
        for (let k = -w; k < w; k++)
          for (let t = -3; t <= 3; t++) {
            const xx = Math.round(Math.cos(a) * k - Math.sin(a) * t);
            const yy = Math.round(Math.sin(a) * k + Math.cos(a) * t);
            p.set(wrap(x + xx), y + yy, t === -3 ? C.G2 : Math.abs(k) % 7 < 1 ? C.S1 : C.G1);
          }
        if (R(i, 6) > 0.5) p.set(wrap(x), y, C.F4);
      }
    }
  } else if (bi === 2) {
    // guglie di cristallo che salgono dal fondo
    for (let i = 0; i < 14; i++) {
      const x = Math.floor((i / 14) * MID_W + R(i, 1) * 30);
      const h = 30 + R(i, 2) * H * 0.55;
      const w = 6 + R(i, 3) * 10;
      const lean = (R(i, 4) - 0.5) * 0.5;
      for (let yy = 0; yy < h; yy++) {
        const hw = w * (1 - yy / h);
        const cxx = x + lean * yy;
        for (let xx = -hw; xx <= hw; xx++) {
          const left = xx < 0;
          p.set(wrap(Math.round(cxx + xx)), bot - yy, left ? (bayer(xx + 9, yy) < 0.5 ? C.M2 : C.T1) : C.M1);
        }
        p.set(wrap(Math.round(cxx)), bot - yy, C.M3);
      }
    }
  } else {
    // creste di ghiaccio, frastagliate
    let y = 0;
    for (let x = 0; x < MID_W; x++) {
      const v = fbm(x / 64, 3, MID_W / 64, 21) * 0.7 + fbm(x / 16, 5, MID_W / 16, 22) * 0.3;
      y = Math.floor(H * (0.15 + v * 0.5));
      for (let k = 0; k < y; k++) {
        const ridge = k > y - 2;
        p.set(x, bot - k, ridge ? C.B2 : (k + x) % 9 === 0 && bayer(x, k) < 0.5 ? C.S5 : C.S4);
      }
    }
  }
  return p.canvas();
}

// ---------- suolo (tile 64 x altezza del suolo) ----------
const GT = 64;
function groundTile(bi: number) {
  const gh = Math.max(8, VH - FLOOR);
  const p = new Pix(GT, gh);
  const R = (x: number, y: number) => hash2(x, y, bi * 17 + 5);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < GT; x++) {
      const d = bayer(x, y);
      const deep = y > 18 ? Math.min(1, (y - 18) / 40) : 0;
      let col: string;
      if (bi === 0) {
        // ponte di metallo: piastre, rivetti, strisce di pericolo, luci
        if (y === 0) col = C.G5;
        else if (y === 1) col = C.G4;
        else if (y < 5) col = ((x + y) >> 2) % 2 ? C.F6 : C.S1;
        else if (y === 5) col = C.G1;
        else if (y < 16) col = x % 32 === 0 ? C.G1 : x % 32 === 1 ? C.G4 : (x % 32 === 4 || x % 32 === 28) && (y === 7 || y === 14) ? C.G5 : C.G3;
        else if (y === 16) col = C.G1;
        else col = deep > d * 1.2 ? C.S1 : x % 16 < 2 ? C.G1 : C.G2;
        if (y === 10 && x % 32 === 16) col = C.T4;
      } else if (bi === 1) {
        const bump = Math.floor(Math.sin(x * 0.2) * 1.5 + Math.sin(x * 0.55) * 1);
        if (y < 2 + bump) col = "";
        else if (y < 4 + bump) col = C.R4;
        else if (R(x >> 1, y >> 1) > 0.93) col = C.R5;
        else col = deep > d ? C.R1 : d > 0.75 - y * 0.01 ? C.R3 : C.R2;
      } else if (bi === 2) {
        if (y === 0) col = C.T4;
        else if (y < 3) col = C.T3;
        else if ((x * 3 + y * 2) % 23 < 2 && y < 14) col = C.M4;
        else col = deep > d ? C.S1 : d > 0.6 ? C.T2 : C.T1;
      } else if (bi === 3) {
        if (y === 0) col = C.W;
        else if (y < 3) col = C.B4;
        else if (y < 6) col = d > 0.5 ? C.B4 : C.B3;
        else if ((x + y * 3) % 29 === 0) col = C.W;
        else col = deep > d ? C.S3 : d > 0.55 ? C.B3 : C.B2;
      } else {
        if (y === 0) col = C.G3;
        else if (y < 3) col = C.G2;
        else if (Math.abs(((x * 7 + y * 5) % 40) - 20) < 1 && y < 20) col = y % 3 ? C.F4 : C.F5;
        else col = deep > d ? C.VOID : x % 21 === 0 ? C.S1 : C.G1;
      }
      if (col) p.set(x, y, col);
    }
  return p.canvas();
}

// ---------- disegno ----------
const mod = (a: number, n: number) => ((a % n) + n) % n;
function tiled(g: CanvasRenderingContext2D, img: HTMLCanvasElement, off: number, y: number, x0: number, x1: number) {
  const w = img.width;
  for (let x = Math.floor(-mod(off, w)); x < x1; x += w) if (x + w > x0) g.drawImage(img, x, y);
}

// cielo + stelle + astro + nebulosa + strutture di un settore, tra le colonne x0..x1 dello schermo
export function drawSpace(g: CanvasRenderingContext2D, bi: number, camX: number, since: number, clock: number, x0: number, x1: number) {
  const b = BIOMES[bi];
  g.save();
  g.beginPath();
  g.rect(x0, 0, x1 - x0, VH);
  g.clip();
  tiled(g, cached(`sky${bi}`, () => skyTile(b)), 0, 0, x0, x1);
  tiled(g, cached("st0", () => starLayer(0)), camX * 0.02, 0, x0, x1);
  tiled(g, cached("st1", () => starLayer(1)), camX * 0.05, 0, x0, x1);
  // astro lontano: entra piano da destra e resta per tutto il settore
  tiled(g, cached(`neb${bi}`, () => nebLayer(b, bi)), camX * 0.08, 0, x0, x1);
  const far = cached(`far${bi}`, FAR[bi]);
  const fx = Math.round(VW * 0.62 - far.width / 2 - since * 0.025 + 60);
  const fy = bi === 0 ? FLOOR - far.height + 20 : bi === 1 ? CEIL + 6 : bi === 2 ? CEIL + 10 : bi === 3 ? CEIL + 4 : Math.round((CEIL + FLOOR) / 2 - far.height / 2 - 20);
  g.drawImage(far, fx, fy);
  tiled(g, cached("st2", () => starLayer(2)), camX * 0.12, 0, x0, x1);
  // stelle che brillano
  for (let i = 0; i < 14; i++) {
    const sx = Math.floor(mod(hash2(i, 77) * VW * 1.3 - camX * 0.04, VW + 20)) - 10;
    const sy = Math.floor(hash2(i, 78) * (FLOOR - 10));
    const ph = Math.sin(clock * (1.5 + hash2(i, 79) * 3) + i * 2);
    if (ph < 0.2) continue;
    g.fillStyle = C.W;
    g.fillRect(sx, sy, 1, 1);
    g.fillStyle = ph > 0.7 ? C.B4 : C.S6;
    g.fillRect(sx - 1, sy, 1, 1);
    g.fillRect(sx + 1, sy, 1, 1);
    g.fillRect(sx, sy - 1, 1, 1);
    g.fillRect(sx, sy + 1, 1, 1);
    if (ph > 0.85) {
      g.fillStyle = C.S6;
      g.fillRect(sx - 2, sy, 1, 1);
      g.fillRect(sx + 2, sy, 1, 1);
      g.fillRect(sx, sy - 2, 1, 1);
      g.fillRect(sx, sy + 2, 1, 1);
    }
  }
  tiled(g, cached(`mid${bi}`, () => midLayer(bi)), camX * 0.3, 0, x0, x1);
  g.restore();
}

export function drawGround(g: CanvasRenderingContext2D, bi: number, camX: number, x0: number, x1: number) {
  g.save();
  g.beginPath();
  g.rect(x0, FLOOR, x1 - x0, VH - FLOOR);
  g.clip();
  // fondo pieno sotto le piastre (i tile di asteroide hanno buchi in cima)
  g.fillStyle = [C.G1, C.R1, C.T1, C.B2, C.G1][bi];
  g.fillRect(x0, FLOOR + 4, x1 - x0, VH - FLOOR);
  tiled(g, cached(`gr${bi}`, () => groundTile(bi)), camX, FLOOR, x0, x1);
  g.restore();
}

// campo di contenimento sul soffitto: puntini che scorrono
export function drawCeiling(g: CanvasRenderingContext2D, bi: number, camX: number, clock: number, x0: number, x1: number) {
  const col = BIOMES[bi].line;
  const y = CEIL - 2;
  g.fillStyle = checker(g, col, 2);
  g.fillRect(x0, y, x1 - x0, 1);
  g.fillStyle = col;
  const off = mod(camX, 24);
  for (let x = Math.floor(x0 - off); x < x1; x += 24) {
    if (x < x0) continue;
    g.fillRect(x, y - 1, 3, 1);
    g.fillRect(x, y + 1, 3, 1);
  }
  // un impulso che corre
  const px = mod(clock * 300, VW + 200) - 100;
  if (px > x0 && px < x1) {
    g.fillStyle = C.W;
    g.fillRect(Math.floor(px), y, 10, 1);
  }
}

export { RAMP };

// prepara in anticipo i livelli di un settore (uno per volta, nei momenti morti)
export function warm(bi: number) {
  const b = BIOMES[bi];
  cached(`sky${bi}`, () => skyTile(b));
  cached(`neb${bi}`, () => nebLayer(b, bi));
  cached(`far${bi}`, FAR[bi]);
  cached(`mid${bi}`, () => midLayer(bi));
  cached(`gr${bi}`, () => groundTile(bi));
}

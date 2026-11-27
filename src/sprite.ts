// Gli sprite di Astromicio, generati una volta all'avvio: primitive ombreggiate del kit (pix.ts)
// quantizzate sulla tavolozza, contorno automatico, qualche dettaglio a mano pixel per pixel.
import { bayer, C, fromMap, Pix, RAMP } from "./pix";

const TAU = Math.PI * 2;
function hash2(x: number, y: number, s = 0) {
  const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return v - Math.floor(v);
}
function vnoise(x: number, y: number, s = 0) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s);
  const b = hash2(xi + 1, yi, s);
  const c = hash2(xi, yi + 1, s);
  const d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export { hash2, vnoise };

export type Sprite = { img: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number };
function sprite(p: Pix): Sprite {
  return { img: p.canvas(), white: p.silhouette(C.W).canvas(), w: p.w, h: p.h };
}

// ---------- il gatto astronauta ----------
// 30x32, guarda a destra. Centro del corpo a (15,17). Piedi a y=29.
export const CAT_W = 30;
export const CAT_H = 32;
const GLASS = C.T5; // segnaposto del vetro del casco, poi diventa trasparente

type Pose = {
  back: [number, number]; // piede dietro
  front: [number, number]; // piede davanti
  hand: [number, number];
  tail: number; // fase della coda
  bob?: number;
  dead?: boolean;
  blink?: boolean;
};

function drawCat(pose: Pose, withHelmet = true): Pix {
  const p = new Pix(CAT_W, CAT_H);
  const b = (pose.bob ?? 0) + 2;
  pose = { ...pose, back: [pose.back[0], pose.back[1] + 2], front: [pose.front[0], pose.front[1] + 2], hand: [pose.hand[0], pose.hand[1] + 2] };
  // coda: una catena di capsule che spunta dietro lo zaino e si arriccia, punta bianca
  {
    let x = 7;
    let y = 12 + b;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.62 - i * 0.32 + Math.sin(pose.tail + i * 0.9) * 0.35;
      const nx = x + Math.cos(a) * 2.2;
      const ny = y + Math.sin(a) * 2.2 - 0.4;
      p.capsule(x, y, nx, ny, 1.7 - i * 0.12, i < 4 ? RAMP.fur : [C.G5, C.G6, C.W]);
      x = nx;
      y = ny;
    }
    p.ball(x, y, 1.3, [C.G6, C.W]);
  }
  // zaino a reazione
  p.box(3, 9 + b, 8, 13, RAMP.metal, 1);
  p.rect(4, 11 + b, 5, 2, C.F3);
  p.rect(4, 11 + b, 5, 1, C.F4);
  p.set(9, 15 + b, C.T4);
  p.set(9, 17 + b, C.F6);
  p.box(4, 21 + b, 6, 3, RAMP.dark, 0);
  p.rect(5, 23 + b, 4, 1, C.G1);
  // gamba dietro (più scura)
  const hipB: [number, number] = [13, 21 + b];
  p.capsule(hipB[0], hipB[1], pose.back[0], pose.back[1], 2.1, RAMP.suit, { bias: -0.35 });
  p.capsule(pose.back[0] - 0.5, pose.back[1] + 0.6, pose.back[0] + 1.2, pose.back[1] + 0.6, 1.5, RAMP.metal, { bias: -0.2 });
  // corpo
  p.capsule(13, 15 + b, 14, 20 + b, 4.6, RAMP.suit);
  p.rect(10, 19 + b, 8, 1, C.B2); // cintura
  p.set(14, 19 + b, C.F6);
  p.rect(15, 16 + b, 2, 2, C.B3); // stemma
  p.set(15, 16 + b, C.B4);
  // gamba davanti
  const hipF: [number, number] = [15, 21 + b];
  p.capsule(hipF[0], hipF[1], pose.front[0], pose.front[1], 2.1, RAMP.suit);
  p.capsule(pose.front[0] - 0.5, pose.front[1] + 0.6, pose.front[0] + 1.4, pose.front[1] + 0.6, 1.6, RAMP.metal);
  // colletto del casco
  p.capsule(10.5, 14 + b, 20, 14 + b, 1.7, [C.G3, C.G4, C.G5, C.G6]);
  // braccio davanti con guanto
  p.capsule(15, 16 + b, pose.hand[0], pose.hand[1], 1.8, RAMP.suit, { bias: 0.1 });
  p.ball(pose.hand[0] + 0.3, pose.hand[1] + 0.2, 1.6, RAMP.red);
  // testa del gatto
  const hx = 16.5;
  const hy = 8 + b;
  const FUR = [C.F3, C.F4, C.F5, C.F6];
  p.ball(hx, hy, 5.2, FUR, { bias: 0.1 });
  // strisce tigrate sulla fronte
  p.set(15, 4 + b, C.F3);
  p.set(16, 4 + b, C.F3);
  p.set(14, 5 + b, C.F3);
  p.set(12, 8 + b, C.F3);
  p.set(12, 9 + b, C.F3);
  // muso bianco e guancia
  p.ball(19.6, 10.4 + b, 2.3, [C.G5, C.G6, C.W]);
  p.set(21, 9 + b, C.M5); // naso
  p.set(21, 10 + b, C.M4);
  p.set(20, 12 + b, C.G4); // bocca
  // occhio lontano (tre quarti)
  if (!pose.dead && !pose.blink) {
    p.set(14, 7 + b, C.S1);
    p.set(14, 8 + b, C.S1);
  }
  // occhio
  if (pose.dead) {
    p.set(17, 6 + b, C.S1);
    p.set(19, 6 + b, C.S1);
    p.set(18, 7 + b, C.S1);
    p.set(17, 8 + b, C.S1);
    p.set(19, 8 + b, C.S1);
  } else if (pose.blink) {
    p.rect(17, 8 + b, 3, 1, C.S1);
  } else {
    p.rect(18, 6 + b, 2, 3, C.S1);
    p.set(17, 7 + b, C.N3);
    p.set(17, 8 + b, C.N2);
    p.set(18, 6 + b, C.W);
  }
  // baffi
  p.set(22, 11 + b, C.W);
  p.set(23, 10 + b, C.W);
  p.set(22, 12 + b, C.G6);
  p.set(23, 13 + b, C.G6);
  if (withHelmet) helmet(p, 16, 7.6 + b, 7.6);
  // orecchie che bucano il casco (ha due tasche apposta)
  p.capsule(13, 3 + b, 12, -1.2 + b, 1.8, FUR, { r2: 0.8, bias: 0.1 });
  p.capsule(18.6, 2.6 + b, 19.6, -1.4 + b, 1.8, FUR, { r2: 0.8 });
  p.set(12, 0 + b, C.M4);
  p.set(12, 1 + b, C.M4);
  p.set(19, 0 + b, C.M3);
  p.set(19, 1 + b, C.M3);
  p.outline();
  p.replace(GLASS, 0);
  return p;
}

// casco: anello di vetro, riflesso in alto a sinistra, interno trasparente
function helmet(p: Pix, cx: number, cy: number, r: number) {
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > r) continue;
      const a = Math.atan2(y + 0.5 - cy, x + 0.5 - cx);
      if (d > r - 1) {
        // bordo: più chiaro in alto a sinistra
        p.set(x, y, a < -Math.PI * 0.35 && a > -Math.PI * 0.9 ? C.B4 : a > 0 && a < Math.PI * 0.7 ? C.B2 : C.B3);
      } else if (d > r - 2.6 && d < r - 1.4 && a < -Math.PI * 0.55 && a > -Math.PI * 0.85) p.set(x, y, C.W);
      else if (!p.get(x, y)) p.set(x, y, GLASS);
    }
  p.set(Math.round(cx - r * 0.25), Math.round(cy - r * 0.7), C.W);
}

const RUN: Pose[] = [0, 1, 2, 3].map((k) => {
  const ph = (k / 4) * TAU;
  const leg = (o: number): [number, number] => [14 + Math.sin(ph + o) * 3.6, 25.6 - Math.max(0, Math.cos(ph + o)) * 1.6];
  return { back: leg(Math.PI), front: leg(0), hand: [18.5 + Math.sin(ph + Math.PI) * 1.5, 18], tail: ph, bob: k % 2 ? -1 : 0 };
});
const FLY: Pose[] = [
  { back: [11.5, 25.4], front: [15.5, 26], hand: [20, 17], tail: 0 },
  { back: [12, 25.6], front: [15, 26.2], hand: [20, 17.5], tail: 1.6 },
  { back: [11.5, 25.4], front: [15.5, 26], hand: [20, 17], tail: 3.2 },
  { back: [11, 25.2], front: [16, 25.8], hand: [20, 16.5], tail: 4.8 },
];
const FALL: Pose = { back: [16, 24.5], front: [19.5, 23.5], hand: [19, 12.5], tail: 2 };

export const CAT = {
  run: RUN.map((p) => sprite(drawCat(p))),
  fly: FLY.map((p) => sprite(drawCat(p))),
  blink: sprite(drawCat({ ...FLY[0], blink: true })),
  fall: sprite(drawCat(FALL)),
  dead: sprite(drawCat({ ...FALL, dead: true })),
};
// solo la testa nel casco (per l'UFO)
const HEAD = drawCat(FLY[0]);

// ---------- fiamma dello zaino: 3 fotogrammi per due potenze ----------
function flame(len: number, k: number): Pix {
  const p = new Pix(9, 18);
  const cx = 4;
  for (let y = 0; y < 18; y++)
    for (let x = 0; x < 9; x++) {
      const t = y / len;
      if (t > 1) continue;
      const wob = Math.sin(y * 1.3 + k * 2.1) * 0.6;
      const hw = (1 - t) * 3.4 * (t < 0.15 ? 0.75 + t * 1.6 : 1) + 0.4;
      const dx = Math.abs(x + 0.5 - cx - 0.5 - wob);
      if (dx > hw) continue;
      const heat = (1 - t) * (1 - dx / (hw + 0.6)) + (bayer(x, y + k) - 0.5) * 0.25;
      p.set(x, y, heat > 0.62 ? C.W : heat > 0.45 ? C.F7 : heat > 0.3 ? C.F6 : heat > 0.16 ? C.F5 : C.F4);
    }
  return p;
}
export const FLAME = { big: [0, 1, 2].map((k) => flame(15 + (k % 2) * 2, k).canvas()), small: [0, 1, 2].map((k) => flame(6 + (k % 2), k).canvas()) };

// ---------- veicoli ----------
// UFO: disco con la cupola, dentro il gatto. 44x32, centro (22,18)
function ufo(k: number): Pix {
  const p = new Pix(44, 34);
  // testa e casco del gatto ritagliati
  for (let y = 0; y < 17; y++)
    for (let x = 6; x < 26; x++) {
      const v = HEAD.d[y * HEAD.w + x];
      if (v && !(x < 11 && y >= 10)) p.set(x + 6, y, v);
    }
  // cupola grande
  for (let y = 0; y < 20; y++)
    for (let x = 6; x < 38; x++) {
      const d = Math.hypot((x + 0.5 - 22) / 13, (y + 0.5 - 19) / 17);
      if (d > 1 || y > 18) continue;
      if (d > 0.92) p.set(x, y, y < 10 && x < 22 ? C.B4 : C.B3);
      else if (d > 0.74 && d < 0.84 && x < 17 && y < 12) p.set(x, y, C.W);
    }
  // disco
  p.capsule(5, 22, 39, 22, 4.6, RAMP.metal, { bias: 0.15 });
  p.capsule(9, 19.5, 35, 19.5, 2.2, [C.G4, C.G5, C.G6, C.W]);
  // luci del bordo che girano
  for (let i = 0; i < 7; i++) {
    const x = 8 + i * 4.7;
    p.ball(x, 23, 1.1, (i + k) % 3 === 0 ? [C.F5, C.F6, C.F7] : (i + k) % 3 === 1 ? [C.T3, C.T4, C.T5] : [C.M3, C.M4, C.M5]);
  }
  // pancia e raggio traente
  p.capsule(16, 27, 28, 27, 2.3, RAMP.dark);
  p.rect(19, 29, 6, 1, k % 2 ? C.T4 : C.T3);
  p.outline();
  return p;
}
export const UFO = [0, 1, 2].map((k) => sprite(ufo(k)));

// razzo dell'iperspazio: il gatto ci sta a cavalcioni. 40x16, centro (20,8)
function rocket(): Pix {
  const p = new Pix(42, 18);
  p.capsule(7, 9, 32, 9, 4.6, RAMP.suit, { r2: 4.2 });
  p.capsule(31, 9, 37.5, 9, 3.8, RAMP.red, { r2: 1 });
  p.rect(12, 5, 2, 9, C.F3);
  p.rect(18, 5, 2, 9, C.F3);
  p.ball(25, 8, 2.1, [C.B1, C.B2, C.B3, C.B4]);
  p.set(24, 7, C.W);
  // alette
  for (let i = 0; i < 4; i++) {
    p.rect(4 + i, 2 + i, 2, 2, C.F3);
    p.rect(4 + i, 14 - i, 2, 2, C.F3);
  }
  p.box(1, 6, 5, 7, RAMP.metal, 1);
  p.outline();
  return p;
}
export const ROCKET = sprite(rocket());

// bolla dello scudo: 2 fotogrammi, 36x36
function bubble(k: number): Pix {
  const p = new Pix(36, 36);
  const r = 16 + (k ? 0.6 : 0);
  for (let y = 0; y < 36; y++)
    for (let x = 0; x < 36; x++) {
      const dx = x + 0.5 - 18;
      const dy = y + 0.5 - 18;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      if (d > r) continue;
      if (d > r - 1) p.set(x, y, a < -0.9 && a > -2.6 ? C.T5 : C.T4);
      else if (d > r - 2.2 && bayer(x, y) < 0.5) p.set(x, y, C.T3);
      else if (d > r - 4 && d < r - 2.6 && a < -1.6 && a > -2.5) p.set(x, y, C.W);
      else if (bayer(x + k, y) < 0.06) p.set(x, y, C.T3);
    }
  return p;
}
export const BUBBLE = [0, 1].map((k) => bubble(k).canvas());

// ---------- oggetti ----------
// cristallo: gemma che gira (4 fotogrammi), 11x13
function crystal(k: number, ramp: readonly string[]): Pix {
  const p = new Pix(11, 13);
  const sx = [1, 0.7, 0.25, 0.7][k];
  const flip = k === 3;
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 11; x++) {
      const u = (x + 0.5 - 5.5) / sx;
      const yy = y + 0.5;
      const hw = yy < 4.5 ? 1.5 + yy * 0.8 : Math.max(0, 5 * (1 - (yy - 4.5) / 7.6));
      if (Math.abs(u) > hw || yy < 0.8 || yy > 12.3) continue;
      const left = flip ? u > 0 : u < 0;
      let i = yy < 4.5 ? (left ? 4 : 3) : left ? 2 : 1;
      if (Math.abs(u) < 0.9 && yy < 4.5) i = 4;
      if (yy > 9.5) i = Math.max(0, i - 1);
      p.set(x, y, ramp[i]);
    }
  p.outline();
  return p;
}
export const CRYSTAL = [0, 1, 2, 3].map((k) => crystal(k, RAMP.cyan).canvas());
export const CRYSTAL_BIG = [0, 1, 2, 3].map((k) => crystal(k, [C.M2, C.M3, C.M4, C.M5, C.M6]).canvas());

// anello del moltiplicatore: metà dietro e metà davanti al gatto. 18x50
function ringHalf(front: boolean, ramp: readonly string[]): Pix {
  const p = new Pix(18, 50);
  const cx = 9;
  const cy = 25;
  for (let y = 0; y < 50; y++)
    for (let x = 0; x < 18; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const d = Math.hypot(dx / 7.5, dy / 23.5);
      const d2 = Math.hypot(dx / 4.2, dy / 20);
      if (d > 1 || d2 < 1) continue;
      if (front ? dx < 0 : dx >= 0) continue;
      const t = (dy + 23) / 46;
      const i = front ? (t < 0.35 ? 3 : t < 0.7 ? 2 : 1) : t < 0.4 ? 1 : 0;
      p.set(x, y, ramp[i]);
      if (front && Math.abs(dx + 5) < 0.8 && dy < -6 && dy > -16) p.set(x, y, C.W);
    }
  p.outline();
  return p;
}
export const RING = {
  back: ringHalf(false, RAMP.gold).canvas(),
  front: ringHalf(true, RAMP.gold).canvas(),
  backDone: ringHalf(false, RAMP.green).canvas(),
  frontDone: ringHalf(true, RAMP.green).canvas(),
};

// capsula dei potenziamenti, 18x18, due fotogrammi
function pod(k: number): Pix {
  const p = new Pix(18, 18);
  p.ball(9, 9, 7.6, RAMP.metal, { bias: 0.1 });
  p.ball(9, 9, 5, k ? [C.M3, C.M4, C.M5, C.M6] : [C.M2, C.M3, C.M4, C.M5]);
  const q = fromMap([".###.", "#...#", "...#.", "..#..", ".....", "..#.."], { "#": C.W });
  p.blit(q, 7, 6);
  p.rect(1, 8, 2, 2, C.F6);
  p.rect(15, 8, 2, 2, C.F6);
  p.outline();
  return p;
}
export const POD = [0, 1].map((k) => pod(k).canvas());

// ---------- ostacoli ----------
// nodo delle barriere laser, 13x13: si accende quando il raggio è attivo
function node(on: boolean, hot: readonly string[]): Pix {
  const p = new Pix(13, 13);
  p.ball(6.5, 6.5, 5.6, RAMP.metal, { bias: 0.1 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    p.set(Math.round(6.5 + Math.cos(a) * 4.2 - 0.5), Math.round(6.5 + Math.sin(a) * 4.2 - 0.5), C.G1);
  }
  p.ball(6.5, 6.5, 2.6, on ? hot : [C.G1, C.G2, C.G3]);
  p.outline();
  return p;
}
export const NODE = {
  laser: [node(false, RAMP.red).canvas(), node(true, [C.F4, C.F5, C.F6, C.F7]).canvas()],
  arc: [node(false, RAMP.cyan).canvas(), node(true, [C.T3, C.T4, C.T5, C.W]).canvas()],
};
// emettitore dei raggi a tutto schermo, 14x12 (guarda a destra; si specchia)
function emitter(on: boolean): Pix {
  const p = new Pix(16, 13);
  p.box(0, 1, 9, 11, RAMP.metal, 1);
  p.rect(1, 3, 2, 7, C.F2);
  p.capsule(9, 6.5, 13, 6.5, 2.8, on ? [C.F5, C.F6, C.F7, C.W] : RAMP.red, { r2: 1.8 });
  p.set(3, 2, C.F6);
  p.outline();
  return p;
}
export const EMITTER = [emitter(false), emitter(true)].map((p) => {
  const r = p.canvas();
  const l = document.createElement("canvas");
  l.width = r.width;
  l.height = r.height;
  const x = l.getContext("2d")!;
  x.translate(r.width, 0);
  x.scale(-1, 1);
  x.drawImage(r, 0, 0);
  return { r, l };
});

// sonda cacciatrice: guarda a sinistra, 20x16
function probe(k: number): Pix {
  const p = new Pix(22, 18);
  // pinne
  p.capsule(12, 4, 17, 1.5, 1.4, RAMP.metal);
  p.capsule(12, 14, 17, 16.5, 1.4, RAMP.metal);
  p.capsule(14, 9, 20, 9, 2, RAMP.dark);
  p.ball(10, 9, 6.6, [C.S3, C.S4, C.S5, C.S6, C.G5]);
  p.rect(9, 3, 1, 12, C.S3);
  // occhio rosso
  p.ball(6, 9, 3, k ? [C.F3, C.F4, C.F6, C.F7] : [C.F2, C.F3, C.F4, C.F6]);
  p.set(5, 8, C.W);
  p.outline();
  return p;
}
export const PROBE = [0, 1].map((k) => sprite(probe(k)));

// traliccio degli archi elettrici (bobina), 12x16; dal basso, si specchia per il soffitto
function coil(): Pix {
  const p = new Pix(13, 17);
  p.box(1, 11, 11, 6, RAMP.metal, 1);
  for (let i = 0; i < 4; i++) p.capsule(4, 10 - i * 2, 9, 10 - i * 2, 1, i % 2 ? [C.R3, C.F5, C.F6] : [C.R2, C.R3, C.F5]);
  p.ball(6.5, 3.5, 3.2, RAMP.cyan);
  p.outline();
  return p;
}
const COIL_P = coil();
export const COIL = (() => {
  const up = COIL_P.canvas();
  const dn = document.createElement("canvas");
  dn.width = up.width;
  dn.height = up.height;
  const x = dn.getContext("2d")!;
  x.translate(0, up.height);
  x.scale(1, -1);
  x.drawImage(up, 0, 0);
  return { up, dn };
})();

// asteroidi: forma rumorosa, crateri, ombreggiatura retinata. 16 rotazioni per taglia
function rock(r: number, seed: number, rot: number, ramp: readonly string[]): Pix {
  const S = Math.ceil(r * 2.6) + 2;
  const p = new Pix(S, S);
  const c = S / 2;
  const s1 = hash2(seed, 1) * TAU;
  const s2 = hash2(seed, 2) * TAU;
  const s3 = hash2(seed, 3) * TAU;
  const R = (a: number) => r * (1 + 0.13 * Math.sin(3 * a + s1) + 0.08 * Math.sin(5 * a + s2) + 0.05 * Math.sin(8 * a + s3));
  const craters = [0, 1, 2, 3].map((i) => ({ a: hash2(seed, 10 + i) * TAU, f: 0.25 + hash2(seed, 20 + i) * 0.5, s: r * (0.16 + hash2(seed, 30 + i) * 0.16) }));
  const L = [-0.6, -0.7, 0.4];
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const a = Math.atan2(dy, dx);
      const rr = R(a - rot);
      const d = Math.hypot(dx, dy);
      if (d > rr) continue;
      const nx = dx / rr;
      const ny = dy / rr;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let v = nx * L[0] + ny * L[1] + nz * L[2];
      for (const cr of craters) {
        const ccx = Math.cos(cr.a + rot) * cr.f * r;
        const ccy = Math.sin(cr.a + rot) * cr.f * r;
        const ex = dx - ccx;
        const ey = dy - ccy;
        if (Math.hypot(ex, ey) < cr.s) v += (ex * L[0] + ey * L[1]) / cr.s > 0 ? 0.25 : -0.4;
      }
      v = v * 0.8 + 0.15 + (bayer(x, y) - 0.5) * 0.22;
      p.set(x, y, ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * ramp.length)))]);
    }
  p.outline();
  return p;
}
export const ROCKS = [7, 11, 16].map((r, i) => Array.from({ length: 16 }, (_, k) => rock(r, 3 + i * 7, (k / 16) * TAU, RAMP.rock).canvas()));

// esplosione: 9 fotogrammi 44x44
function boom(k: number): Pix {
  const p = new Pix(44, 44);
  const t = k / 8;
  const R = 5 + Math.sqrt(t) * 17;
  const ramp = [C.S4, C.G2, C.F2, C.F3, C.F4, C.F5, C.F6, C.F7, C.W];
  for (let y = 0; y < 44; y++)
    for (let x = 0; x < 44; x++) {
      const dx = x + 0.5 - 22;
      const dy = y + 0.5 - 22;
      const a = Math.atan2(dy, dx);
      const n = vnoise(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + 5 + k * 0.4, 9);
      const d = Math.hypot(dx, dy) / (R * (0.8 + n * 0.35));
      if (d > 1) continue;
      const hole = vnoise(x * 0.25, y * 0.25 + k, 4);
      if (t > 0.35 && hole < (t - 0.35) * 1.4) continue;
      if (t > 0.5 && d < (t - 0.5) * 1.6) continue;
      let heat = (1 - d * 0.7) * (1 - t * 1.05) * 1.25 + (bayer(x, y) - 0.5) * 0.18;
      heat = Math.max(0, Math.min(0.999, heat));
      p.set(x, y, ramp[Math.floor(heat * ramp.length)]);
    }
  return p;
}
export const BOOM = Array.from({ length: 9 }, (_, k) => boom(k).canvas());

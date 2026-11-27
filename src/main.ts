import { initAudio, isMuted, pauseMusic, setTempo, setZampogna, sfx, startMusic, stopMusic, thrust, toggleMute } from "./audio";
import { board, player, setNick, submit, type Board } from "./scores";
import { buildMoka, buildPanettone, buildSprites, SPRITE_H, SPRITE_W, type FrameName } from "./sprite";

// Befana Turbo: la Befana su una scopa a reazione attraversa i tetti d'Italia di notte.
// Tieni premuto per salire. Le caramelle finiscono nel sacco, il sacco pesa, e si svuota solo
// passando basso sopra i camini con la calza appesa: consegne di fila moltiplicano i punti.
// Tutto è disegnato su un buffer a bassa risoluzione, poi ingrandito senza smussare.

const FONT = "'Press Start 2P', monospace";
const COVER = new URLSearchParams(location.search).has("cover");
const INK = "#1b1024";
const CANDY = ["#ff4d5e", "#ffd34a", "#62e08a", "#5ec8ff", "#ff8ad8", "#ffffff"];
const FIRE = ["#fff6c2", "#ffd84a", "#ff9a2a", "#ef4a2f"];

// ---------- utilità ----------
const rnd = Math.random;
const rand = (a: number, b: number) => a + rnd() * (b - a);
const rint = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function mixHex(a: string, b: string, t: number) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp(pa >> 16, pb >> 16, t));
  const gg = Math.round(lerp((pa >> 8) & 255, (pb >> 8) & 255, t));
  const bb = Math.round(lerp(pa & 255, pb & 255, t));
  return `rgb(${r},${gg},${bb})`;
}

// ---------- canvas ----------
const canvas = document.getElementById("game") as HTMLCanvasElement;
const out = canvas.getContext("2d")!;
const buf = document.createElement("canvas");
const g = buf.getContext("2d")!;
let VW = 320;
let VH = 240;
let SCALE = 3;
let ROOF = 206; // linea dei colmi: il "pavimento"
let CEIL = 24; // sotto l'HUD
let overlay: HTMLCanvasElement;

function layout() {
  if (COVER) {
    VW = 315;
    VH = 250;
  } else {
    const w = window.innerWidth;
    const h = window.innerHeight;
    let s = h / 240;
    let vw = w / s;
    let vh = 240;
    if (vw < 216) {
      // telefono in verticale: si allarga la vista fin dove serve, e si guadagna un po' di cielo
      s = w / 216;
      vw = 216;
      vh = Math.floor(h / s);
    }
    VW = Math.round(Math.min(vw, 430));
    VH = vh;
  }
  // in verticale lo schermo è alto: la fascia di volo resta ~250, il resto è cielo sopra e case sotto
  const band = Math.min(VH - 58, 250);
  const extra = VH - 58 - band;
  ROOF = VH - 34 - Math.round(extra * 0.4);
  CEIL = ROOF - band;
  buf.width = VW;
  buf.height = VH;
  g.imageSmoothingEnabled = false;
  overlay = document.createElement("canvas");
  overlay.width = VW;
  overlay.height = VH;
  const o = overlay.getContext("2d")!;
  const v = o.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.4, VW / 2, VH / 2, Math.max(VW, VH) * 0.8);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(5,4,20,0.5)");
  o.fillStyle = v;
  o.fillRect(0, 0, VW, VH);
  layers.clear();
}

function fitCanvas() {
  const dpr = window.devicePixelRatio || 1;
  SCALE = COVER ? 2 : Math.min(window.innerWidth / VW, window.innerHeight / VH);
  canvas.style.width = `${Math.round(VW * SCALE)}px`;
  canvas.style.height = `${Math.round(VH * SCALE)}px`;
  nickForm.style.setProperty("--u", `${SCALE * 0.75}px`);
  formY = -1;
  canvas.width = Math.round(VW * SCALE * dpr);
  canvas.height = Math.round(VH * SCALE * dpr);
}
window.addEventListener("resize", () => {
  layout();
  fitCanvas();
  if (state === "title") reset();
});

// ---------- storage ----------
function loadBest(): number {
  try {
    return Number(localStorage.getItem("befana-turbo-best") || 0);
  } catch {
    return 0;
  }
}
function saveBest(v: number) {
  try {
    localStorage.setItem("befana-turbo-best", String(v));
  } catch {
    /* pazienza */
  }
}

// ---------- nick + classifica ----------
const nickForm = document.getElementById("nick") as HTMLFormElement;
const nickInput = nickForm.querySelector("input")!;
nickInput.value = player().nick || "";
nickForm.addEventListener("submit", (e) => {
  e.preventDefault();
  setNick(nickInput.value);
  nickInput.blur();
  initAudio();
  startGame();
});
document.getElementById("skip")!.addEventListener("click", () => {
  initAudio();
  startGame();
});
let lb: Board | null = null;
let lbState: "idle" | "loading" | "ok" | "off" = "idle";
function showForm(on: boolean) {
  if (!on && nickForm.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  nickForm.hidden = !on;
  if (on && !isTouch && !matchMedia("(pointer: coarse)").matches) setTimeout(() => nickInput.focus(), 0);
}
let formY = -1;
function placeForm(y: number) {
  if (y === formY) return;
  formY = y;
  const r = canvas.getBoundingClientRect();
  nickForm.style.top = `${r.top + (y * r.height) / VH}px`;
}

// ---------- input: un solo tasto ----------
const keys = new Set<string>();
const pointers = new Set<number>();
let pressQueued = false; // fronte di salita (panettone, menu)
let isTouch = matchMedia("(pointer: coarse)").matches;
const FLY_KEYS = [" ", "arrowup", "w", "z", "x", "enter"];
const held = () => pointers.size > 0 || FLY_KEYS.some((k) => keys.has(k));

window.addEventListener("keydown", (e) => {
  if (!nickForm.hidden && nickForm.contains(e.target as Node)) return; // si sta scrivendo il nick
  if ([" ", "ArrowUp", "ArrowDown"].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  initAudio();
  if (k === "escape" && state === "over" && overDelay <= 0) return toTitle();
  if (k === "m") return void toggleMute();
  if (k === "p") return togglePause();
  keys.add(k);
  if (FLY_KEYS.includes(k)) press();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => {
  keys.clear();
  pointers.clear();
});

// bottoni dell'HUD (in pixel di gioco)
const btnMute = () => ({ x: VW - 19, y: 4, w: 15, h: 15 });
const btnPause = () => ({ x: VW - 37, y: 4, w: 15, h: 15 });
const inside = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
  x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 3 && y <= b.y + b.h + 3;

window.addEventListener(
  "pointerdown",
  (e) => {
    if (!nickForm.hidden && nickForm.contains(e.target as Node)) return;
    if (e.pointerType === "touch") isTouch = true;
    initAudio();
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VW;
    const y = ((e.clientY - r.top) / r.height) * VH;
    if (state === "play" || state === "dying") {
      if (inside(btnMute(), x, y)) return void toggleMute();
      if (state === "play" && inside(btnPause(), x, y)) return togglePause();
    }
    e.preventDefault();
    pointers.add(e.pointerId);
    press();
  },
  { passive: false },
);
for (const ev of ["pointerup", "pointercancel"] as const) window.addEventListener(ev, (e) => pointers.delete(e.pointerId));
window.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("touchstart", (e) => {
  if (nickForm.hidden || !nickForm.contains(e.target as Node)) e.preventDefault();
}, { passive: false });

function press() {
  if (paused) {
    togglePause();
    return;
  }
  pressQueued = true;
}

let paused = false;
function togglePause() {
  if (state !== "play") return;
  paused = !paused;
  pauseMusic(paused);
}
document.addEventListener("visibilitychange", () => {
  if (document.hidden && state === "play" && !paused) togglePause();
});

// ---------- immagini ----------
const SPR = buildSprites();
const MOKA = buildMoka();
const PANETTONE = buildPanettone();

// ---------- zone: un viaggio da nord a sud ----------
type Zone = { name: string; sky: [string, string, string]; far: string; mid: string; wall: string[]; roof: string; land: Landmark };
type Landmark = "duomo" | "venezia" | "firenze" | "roma" | "napoli" | "sicilia";
const ZONES: Zone[] = [
  { name: "MILANO", sky: ["#0a0c26", "#25204c", "#5b3b6e"], far: "#221d48", mid: "#171433", wall: ["#c9a27a", "#b98a6a", "#a99c8a"], roof: "#9a4a34", land: "duomo" },
  { name: "VENEZIA", sky: ["#061424", "#123a52", "#3f7a88"], far: "#123047", mid: "#0c2134", wall: ["#d98a6a", "#e2b07a", "#c66a5a"], roof: "#a8503a", land: "venezia" },
  { name: "FIRENZE", sky: ["#120a22", "#3a1d3a", "#8c4b48"], far: "#2a173a", mid: "#1c0f29", wall: ["#e0c49a", "#d2b07c", "#c7a88a"], roof: "#b0583a", land: "firenze" },
  { name: "ROMA", sky: ["#0d0920", "#331e48", "#7c3e60"], far: "#271a40", mid: "#1a112d", wall: ["#e09a5e", "#d27a4a", "#e8b46a"], roof: "#a5462e", land: "roma" },
  { name: "NAPOLI", sky: ["#07122c", "#1c2c62", "#55488a"], far: "#18224d", mid: "#101735", wall: ["#e7c76a", "#e48f7a", "#9fc0b0"], roof: "#9c4a36", land: "napoli" },
  { name: "SICILIA", sky: ["#100a1e", "#3a1830", "#9a4a3a"], far: "#2c1430", mid: "#1d0e21", wall: ["#ead2a0", "#dcb880", "#f0e0b8"], roof: "#b4603e", land: "sicilia" },
];
const ZONE_M = 600; // metri per città
const zoneIdx = (m: number) => Math.floor(m / ZONE_M);
const zoneOf = (m: number) => ZONES[zoneIdx(m) % ZONES.length];

// ---------- strati di sfondo, generati una volta per zona ----------
const layers = new Map<string, HTMLCanvasElement>();
const FAR_W = 640;
const MID_W = 420;

function stepTri(c: CanvasRenderingContext2D, cx: number, by: number, w: number, h: number) {
  for (let y = 0; y < h; y++) {
    const hw = Math.max(1, Math.round((w / 2) * (y / h)));
    c.fillRect(Math.round(cx - hw / 2 - hw / 2), by - h + y, hw * 2 - (hw > 1 ? 0 : 1), 1);
  }
}
function domeRows(c: CanvasRenderingContext2D, cx: number, by: number, r: number, squash = 1) {
  const h = Math.round(r * squash);
  for (let y = 0; y < h; y++) {
    const t = 1 - y / h;
    const hw = Math.round(Math.sqrt(1 - t * t) * r);
    c.fillRect(cx - hw, by - h + y, hw * 2, 1);
  }
}
function windows(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, dense = 0.35) {
  for (let wy = y + 3; wy < y + h - 3; wy += 6)
    for (let wx = x + 2; wx < x + w - 2; wx += 4) {
      const r = hash(seed + wx * 1.7 + wy * 3.1);
      if (r < dense) {
        c.fillStyle = r < dense * 0.25 ? "#ffe9a8" : r < dense * 0.6 ? "#f2b45a" : "#c98a46";
        c.fillRect(wx, wy, 1, 2);
      }
    }
}

function buildFar(z: Zone): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = FAR_W;
  c.height = VH;
  const x = c.getContext("2d")!;
  const base = ROOF - 6;
  x.fillStyle = z.far;
  // case lontane
  let px = 0;
  let i = 0;
  while (px < FAR_W) {
    const w = 14 + Math.floor(hash(i * 3.3 + z.name.length) * 22);
    const h = 18 + Math.floor(hash(i * 5.1 + 2) * 26);
    x.fillStyle = z.far;
    x.fillRect(px, base - h, w, h + 40);
    windows(x, px, base - h, w, h, i * 13 + 7, 0.18);
    px += w;
    i++;
  }
  x.fillStyle = z.far;
  const L = 330; // il monumento sta qui
  switch (z.land) {
    case "duomo": {
      x.fillRect(L - 60, base - 46, 120, 46);
      stepTri(x, L, base - 46, 70, 22);
      for (let k = -9; k <= 9; k++) {
        const sx = L + k * 6;
        const sh = 18 + (9 - Math.abs(k)) * 3 + (k % 2 ? 0 : 6);
        x.fillRect(sx, base - 46 - sh, 2, sh);
        x.fillRect(sx - 1, base - 46 - sh + 3, 4, 1);
      }
      x.fillRect(L - 2, base - 128, 4, 82);
      stepTri(x, L, base - 128, 6, 10);
      x.fillStyle = "#ffd34a";
      x.fillRect(L - 1, base - 141, 2, 4); // la Madonnina
      x.fillStyle = "#f2b45a";
      for (let k = -4; k <= 4; k++) x.fillRect(L + k * 12 - 1, base - 36, 2, 6); // rosoni e vetrate
      break;
    }
    case "venezia": {
      x.fillRect(L - 8, base - 100, 16, 100);
      x.fillRect(L - 10, base - 104, 20, 4);
      stepTri(x, L, base - 104, 22, 24);
      x.fillStyle = "#ffd34a";
      x.fillRect(L - 1, base - 131, 2, 3);
      x.fillStyle = "#f2b45a";
      x.fillRect(L - 6, base - 98, 3, 6);
      x.fillRect(L - 1, base - 98, 3, 6);
      x.fillRect(L + 4, base - 98, 3, 6);
      x.fillStyle = z.far;
      x.fillRect(L + 30, base - 34, 90, 34);
      for (const [dx, r] of [[44, 12], [75, 15], [106, 12]] as const) {
        domeRows(x, L + dx, base - 34, r, 0.9);
        x.fillRect(L + dx - 1, base - 34 - r - 6, 2, 6);
      }
      break;
    }
    case "firenze": {
      x.fillRect(L - 40, base - 40, 80, 40);
      x.fillRect(L - 30, base - 54, 60, 14);
      domeRows(x, L, base - 54, 30, 1.25);
      x.fillRect(L - 4, base - 100, 8, 12);
      stepTri(x, L, base - 100, 8, 8);
      x.fillStyle = "#33213f";
      for (let k = -2; k <= 2; k++) x.fillRect(L + k * 10, base - 88, 1, 32);
      x.fillStyle = z.far;
      // torre di Palazzo Vecchio
      x.fillRect(L + 90, base - 60, 30, 60);
      x.fillRect(L + 98, base - 110, 12, 50);
      x.fillRect(L + 96, base - 112, 16, 4);
      for (let k = 0; k < 4; k++) x.fillRect(L + 96 + k * 4, base - 115, 2, 3);
      x.fillRect(L + 101, base - 124, 6, 12);
      x.fillStyle = "#f2b45a";
      x.fillRect(L + 102, base - 104, 4, 4);
      break;
    }
    case "roma": {
      // Colosseo: ovale a tre ordini di archi, con il lato destro crollato
      for (let y = 0; y < 56; y++) {
        const broken = y < 12 ? 40 : 0;
        x.fillRect(L - 70, base - 56 + y, 140 - broken, 1);
      }
      x.fillStyle = "#f2b45a";
      for (let row = 0; row < 3; row++)
        for (let k = 0; k < 12; k++) {
          const ax = L - 66 + k * 11;
          if (row === 0 && ax > L + 25) continue;
          x.fillStyle = hash(k + row * 9) > 0.35 ? "#d98f4a" : "#7a4a3a";
          x.fillRect(ax + 2, base - 48 + row * 16, 5, 9);
        }
      x.fillStyle = z.far;
      // cupola di San Pietro
      x.fillRect(L + 110, base - 30, 70, 30);
      x.fillRect(L + 125, base - 44, 40, 14);
      domeRows(x, L + 145, base - 44, 22, 1.1);
      x.fillRect(L + 143, base - 78, 4, 10);
      x.fillRect(L + 144, base - 84, 2, 6);
      break;
    }
    case "napoli": {
      // Vesuvio a due gobbe
      for (let y = 0; y < 90; y++) {
        const t = y / 90;
        const hw = 40 + t * 150;
        x.fillRect(L - hw, base - 90 + y, hw * 2, 1);
      }
      x.fillStyle = z.mid;
      x.fillRect(L - 18, base - 90, 36, 4);
      x.fillStyle = z.far;
      for (let y = 0; y < 30; y++) x.fillRect(L - 120 - (30 - y), base - 66 + y, 70 + y * 2, 1);
      // pini marittimi
      for (const px2 of [L + 170, L + 210]) {
        x.fillRect(px2, base - 40, 2, 40);
        x.fillRect(px2 - 14, base - 48, 30, 6);
        x.fillRect(px2 - 10, base - 52, 22, 4);
      }
      break;
    }
    case "sicilia": {
      // Etna con la lava, tempio greco davanti
      for (let y = 0; y < 100; y++) {
        const t = y / 100;
        x.fillRect(L - 30 - t * 200, base - 100 + y, 60 + t * 400, 1);
      }
      x.fillStyle = "#ef4a2f";
      x.fillRect(L - 10, base - 100, 20, 2);
      for (let k = 0; k < 18; k++) x.fillRect(L - 4 + Math.round(Math.sin(k * 0.8) * 4), base - 98 + k * 2, 2, 2);
      x.fillStyle = z.far;
      x.fillRect(L - 160, base - 30, 70, 30);
      stepTri(x, L - 125, base - 30, 74, 10);
      x.fillStyle = z.mid;
      for (let k = 0; k < 6; k++) x.fillRect(L - 156 + k * 12 + 6, base - 26, 4, 26);
      break;
    }
  }
  return c;
}

function buildMid(z: Zone): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = MID_W;
  c.height = VH;
  const x = c.getContext("2d")!;
  const base = ROOF + 2;
  let px = 0;
  let i = 0;
  while (px < MID_W) {
    const w = 22 + Math.floor(hash(i * 7.7 + 1) * 30);
    const h = 22 + Math.floor(hash(i * 2.9 + 4) * 34);
    x.fillStyle = z.mid;
    x.fillRect(px, base - h, w, h + 40);
    // tetto a falde o terrazzo con antenna
    if (hash(i * 4.4) > 0.5) stepTri(x, px + w / 2, base - h, w + 4, 6);
    else {
      x.fillRect(px + 4, base - h - 10, 1, 10);
      x.fillRect(px + 1, base - h - 8, 7, 1);
    }
    windows(x, px, base - h, w, h, i * 31 + 3, 0.3);
    // filo di luci da una casa all'altra
    if (hash(i * 9.9) > 0.55 && px + w + 30 < MID_W) {
      for (let k = 0; k < 24; k++) {
        const t = k / 23;
        const lx = px + w - 2 + t * 28;
        const ly = base - h + 6 + Math.sin(t * Math.PI) * 6;
        x.fillStyle = CANDY[k % 5];
        if (k % 3 === 0) x.fillRect(Math.round(lx), Math.round(ly), 1, 1);
      }
    }
    px += w + (hash(i * 1.3) > 0.7 ? 4 : 0);
    i++;
  }
  return c;
}
function layer(kind: "far" | "mid", z: Zone) {
  const key = `${kind}-${z.name}`;
  let c = layers.get(key);
  if (!c) {
    c = kind === "far" ? buildFar(z) : buildMid(z);
    layers.set(key, c);
  }
  return c;
}

// ---------- mondo ----------
type Light = { x: number; y: number; len: number; ang: number; spin: number; near: boolean; done: boolean; dead: number };
type Rocket = { y: number; t: number; phase: "warn" | "lock" | "fly"; x: number; near: boolean; dead: boolean };
type Drone = { x: number; y0: number; y: number; amp: number; freq: number; t: number; dead: boolean; near: boolean; done: boolean };
type Candy = { x: number; y: number; c: number; taken: boolean; vx: number; vy: number; magnet: boolean };
type Box = { x: number; y: number; taken: boolean };
type Chimney = { x: number; state: "wait" | "done" | "missed"; puff: number };
type House = { x: number; w: number; wall: string; style: number; seed: number };
type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number; grav: number; kind: "sq" | "star" | "note" | "candy" | "smoke"; screen?: boolean };
type Popup = { x: number; y: number; text: string; color: string; t: number; big: boolean };

let lights: Light[] = [];
let rockets: Rocket[] = [];
let drones: Drone[] = [];
let candies: Candy[] = [];
let boxes: Box[] = [];
let chimneys: Chimney[] = [];
let houses: House[] = [];
let parts: Particle[] = [];
let popups: Popup[] = [];
let flakes: { x: number; y: number; s: number; d: number }[] = [];

type Mount = "none" | "moka" | "panettone";
const P = {
  x: 0, // posizione sullo schermo, fissa
  y: 0,
  vy: 0,
  mount: "none" as Mount,
  mountT: 0,
  zamp: 0,
  inv: 0,
  sx: 1,
  sy: 1,
  rot: 0,
  ground: false,
  dvx: 0, // velocità di rotolamento da morta
  dyingT: 0,
  spin: 0,
};

type State = "title" | "play" | "dying" | "over";
let state: State = "title";
let camX = 0;
let speed = 120;
let speedMul = 1;
let dist = 0;
let delivered = 0; // punti dalle consegne
let sack = 0;
let streak = 0;
let deliveries = 0;
let candiesTotal = 0;
let best = loadBest();
let clock = 0;
let shake = 0;
let flash = 0;
let flashColor = "#fff";
let hitstop = 0;
let overDelay = 0;
let overLine = "";
let nextX = 0;
let nextChimney = 0;
let nextHouse = 0;
let rocketT = 0;
let lastZone = 0;
let banner = 0;
let bannerText = "";
let boxCooldown = 0;
let autopilot = false;
let wasHeld = false;
let godMode = false; // solo test in locale

const OVER_LINES = [
  "LA CALZA RESTA VUOTA",
  "SCOPA DA REVISIONARE",
  "CI VEDIAMO IL 6 GENNAIO",
  "CARBONE PER TUTTI",
  "LA BEFANA VIEN DI NOTTE...",
  "...STANOTTE SI E' FERMATA",
];
const NEAR_WORDS = ["PELO!", "UHH!", "PER UN SOFFIO!", "SCIALLE SALVO!"];

function D() {
  return clamp(dist / 2500, 0, 1);
}

function reset() {
  lights = [];
  rockets = [];
  drones = [];
  candies = [];
  boxes = [];
  chimneys = [];
  houses = [];
  parts = [];
  popups = [];
  camX = 0;
  speed = 120;
  speedMul = 1;
  dist = 0;
  delivered = 0;
  sack = 0;
  streak = 0;
  deliveries = 0;
  candiesTotal = 0;
  P.x = Math.round(VW * (VW < 260 ? 0.24 : 0.28));
  P.y = ROOF - 9;
  P.vy = 0;
  P.mount = "none";
  P.mountT = 0;
  P.zamp = 0;
  P.inv = 0;
  P.sx = P.sy = 1;
  P.rot = 0;
  P.spin = 0;
  P.ground = true;
  nextX = VW + 60;
  nextChimney = VW * 2.2;
  nextHouse = -20;
  rocketT = 8;
  lastZone = 0;
  banner = 0;
  boxCooldown = 300;
  hitstop = 0;
  setZampogna(false);
  flakes = Array.from({ length: 70 }, () => ({ x: rand(0, VW), y: rand(0, VH), s: rand(0.3, 1), d: rand(0, 6) }));
  fillWorld();
}

// ---------- generazione ----------
function fillWorld() {
  while (nextHouse < camX + VW * 2.2) {
    const w = rint(40, 86);
    const z = zoneOf((nextHouse + w / 2) / 10);
    houses.push({ x: nextHouse, w, wall: pick(z.wall), style: rint(0, 3), seed: rnd() * 1000 });
    nextHouse += w;
  }
  while (nextChimney < camX + VW * 2) {
    chimneys.push({ x: nextChimney, state: "wait", puff: 0 });
    nextChimney += rand(620, 900) + D() * 150;
  }
  // la pausa tra un gruppo e l'altro è in tempo, non in pixel: a tutta velocità resta giocabile
  while (nextX < camX + VW + 80) nextX += spawnPattern(nextX) + speed * rand(0.6, 1) * (1 - D() * 0.25);
}

const bandTop = () => CEIL + 6;
const bandBot = () => ROOF - 4;
// le luminarie non chiudono la corsia bassa sopra un camino
function nearChimney(x0: number, x1: number) {
  return chimneys.some((c) => c.x > x0 - 50 && c.x < x1 + 50);
}
function addLight(x: number, y: number, len: number, ang: number, spin = 0) {
  const hy = (Math.abs(Math.sin(ang)) * len) / 2;
  if (!spin && y + hy > ROOF - 46 && nearChimney(x - len / 2, x + len / 2)) y = ROOF - 46 - hy;
  y = clamp(y, bandTop() + hy, bandBot() - hy);
  lights.push({ x, y, len, ang, spin, near: false, done: false, dead: 0 });
}
function candyLine(x: number, y: number, n: number, dy = 0) {
  for (let i = 0; i < n; i++) candies.push({ x: x + i * 11, y: clamp(y + dy * i, bandTop() + 4, bandBot() - 6), c: i % CANDY.length, taken: false, vx: 0, vy: 0, magnet: false });
  return n * 11;
}
const SHAPES = [
  [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."], // cuore
  ["...#...", "..###..", "#######", ".#####.", ".##.##.", "#.....#"], // stella
  ["######", "#.....", "#####.", "#....#", "#....#", ".####."], // 6 (gennaio)
];

function spawnPattern(x: number): number {
  const d = D();
  const H = bandBot() - bandTop();
  const r = rnd();
  // regalo (power-up) ogni tanto
  if (boxCooldown <= 0 && x > 900) {
    boxCooldown = rand(1400, 2100);
    const y = rand(bandTop() + 30, bandBot() - 40);
    boxes.push({ x, y, taken: false });
    candyLine(x + 30, y, 5);
    return 90;
  }
  if (r < 0.26) {
    // formazione di caramelle
    const k = rnd();
    const y = rand(bandTop() + 20, bandBot() - 30);
    if (k < 0.35) return candyLine(x, y, rint(8, 14));
    if (k < 0.65) {
      const n = rint(12, 18);
      const amp = rand(16, 34);
      for (let i = 0; i < n; i++) candies.push({ x: x + i * 10, y: clamp(y + Math.sin(i * 0.55) * amp, bandTop() + 4, bandBot() - 6), c: i % 6, taken: false, vx: 0, vy: 0, magnet: false });
      return n * 10;
    }
    const sh = pick(SHAPES);
    const y0 = clamp(y - 25, bandTop() + 4, bandBot() - 62);
    sh.forEach((row, ry) =>
      [...row].forEach((ch, rx) => {
        if (ch === "#") candies.push({ x: x + rx * 10, y: y0 + ry * 10, c: ry % 6, taken: false, vx: 0, vy: 0, magnet: false });
      }),
    );
    return sh[0].length * 10;
  }
  if (r < 0.5) {
    // una luminaria, a volte rotante
    const len = rand(44, 66) + d * 30;
    const ang = pick([0, Math.PI / 2, Math.PI / 2, Math.PI / 4, -Math.PI / 4]);
    const spin = d > 0.25 && rnd() < 0.3 ? pick([-1, 1]) * rand(1.2, 2 + d) : 0;
    addLight(x + 20, rand(bandTop(), bandBot()), spin ? len * 0.9 : len, ang, spin);
    if (rnd() < 0.6) candyLine(x - 10, rnd() < 0.5 ? bandTop() + 10 : bandBot() - 12, 5);
    return 50;
  }
  if (r < 0.66) {
    // porta: due verticali, si passa nel buco
    const gap = 62 - d * 12;
    const mid = rand(bandTop() + gap / 2 + 20, bandBot() - gap / 2 - 20);
    const l1 = mid - gap / 2 - bandTop();
    const l2 = bandBot() - (mid + gap / 2);
    if (l1 > 16) addLight(x + 10, bandTop() + l1 / 2, l1, Math.PI / 2);
    if (l2 > 16) addLight(x + 10, bandBot() - l2 / 2, l2, Math.PI / 2);
    candyLine(x - 22, mid, 6);
    return 50;
  }
  if (r < 0.8) {
    // slalom: alto, basso, alto
    const n = d > 0.4 ? 3 : 2;
    const len = H * 0.48;
    const gap = Math.max(85, speed * 0.85);
    const first = rnd() < 0.5 ? 0 : 1;
    for (let i = 0; i < n; i++) {
      const top = i % 2 === first;
      addLight(x + i * gap, top ? bandTop() + len / 2 : bandBot() - len / 2, len, Math.PI / 2);
    }
    return n * gap;
  }
  if (r < 0.9 && dist > 500) {
    // droni delle consegne rapide (concorrenza)
    const n = d > 0.5 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const y0 = rand(bandTop() + 30, bandBot() - 30);
      drones.push({ x: x + i * 70, y0, y: y0, amp: rand(20, 40), freq: rand(1.5, 2.5), t: rnd() * 6, dead: false, near: false, done: false });
    }
    candyLine(x, bandTop() + 12, 4);
    return n * 70;
  }
  // scala di diagonali
  const gap = Math.max(60, speed * 0.55);
  for (let i = 0; i < 3; i++) addLight(x + i * gap, bandTop() + H * (0.25 + i * 0.25), 46, Math.PI / 4 * (i % 2 ? -1 : 1));
  return gap * 3;
}

// ---------- effetti ----------
function burst(x: number, y: number, colors: string[] | string, n: number, sp = 120, grav = 300, size = 2, kind: Particle["kind"] = "sq") {
  for (let i = 0; i < n; i++) {
    const a = rnd() * Math.PI * 2;
    const s = sp * (0.3 + rnd() * 0.7);
    const life = rand(0.35, 0.9);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life, max: life, color: Array.isArray(colors) ? pick(colors) : colors, size, grav, kind });
  }
}
// i popup vivono sullo schermo: nascono dove succede la cosa, poi salgono fermi
function popup(x: number, y: number, text: string, color: string, big = false) {
  popups.push({ x: x - camX, y, text, color, t: 0, big });
}
function firework(x: number, y: number) {
  const col = pick(CANDY);
  burst(x, y, [col, "#ffffff", col], 40, 160, 80, 2, "star");
  flash = 0.15;
  flashColor = col;
}

// ---------- partita ----------
function startGame() {
  showForm(false);
  pressQueued = false;
  paused = false;
  autopilot = false;
  sfx.select();
  reset();
  state = "play";
  wasHeld = false;
  banner = 2.6;
  bannerText = ZONES[0].name;
  startMusic();
}
function toTitle() {
  state = "title";
  nickInput.value = player().nick || "";
  reset();
  showForm(true);
}

function hit(kind: "zap" | "boom" | "drone") {
  if (state !== "play" || P.inv > 0 || godMode) return;
  if (P.mount === "moka") return;
  if (P.mount === "panettone") {
    // il panettone fa da scudo: scoppia e lei ne esce
    P.mount = "none";
    P.inv = 1.6;
    P.vy = -160;
    sfx.pop();
    burst(P.x + camX, P.y - 16, ["#a8561f", "#f3cf6a", "#3a1630", "#e9e6f2", "#3e5aa8"], 50, 200, 400, 2);
    shake = 0.35;
    hitstop = 0.08;
    popup(P.x + camX, P.y - 30, "PANETTONE ESPLOSO!", "#f3cf6a");
    return;
  }
  die(kind);
}

let lastKill = "";
function die(kind: "zap" | "boom" | "drone") {
  lastKill = kind;
  state = "dying";
  thrust(false);
  if (kind === "zap") sfx.zap();
  else sfx.boom();
  sfx.thud();
  P.dvx = speed * speedMul;
  P.vy = -180;
  P.spin = 9;
  P.dyingT = 0;
  shake = 0.6;
  hitstop = 0.18;
  flash = 0.35;
  flashColor = kind === "zap" ? "#bfe8ff" : "#ffb04a";
  burst(P.x + camX, P.y, kind === "zap" ? ["#ffffff", "#9fe0ff", "#5ec8ff"] : FIRE, 40, 200, 300, 2, "star");
  if (sack > 0) {
    // il sacco si apre: caramelle dappertutto
    for (let i = 0; i < Math.min(sack, 40); i++)
      parts.push({ x: P.x + camX - 6, y: P.y, vx: rand(-60, 160), vy: rand(-220, -60), life: 1.4, max: 1.4, color: pick(CANDY), size: 3, grav: 500, kind: "candy" });
    popup(P.x + camX, Math.max(46, P.y - 26), `PERSE ${sack} CARAMELLE`, "#ff8a8a");
    sack = 0;
  }
  setZampogna(false);
}

function gameOver() {
  state = "over";
  const sc = score();
  overLine = pick(OVER_LINES);
  if (sc > best) {
    best = sc;
    saveBest(best);
  }
  lb = null;
  lbState = "loading";
  const run = sc > 0 ? submit(sc, Math.floor(dist), deliveries) : Promise.resolve(null);
  run
    .then(() => board(5))
    .then((b) => {
      lb = b;
      lbState = b ? "ok" : "off";
    });
  sfx.over();
  stopMusic();
  overDelay = 0.9;
  pressQueued = false;
}
const score = () => Math.floor(dist) + delivered;

function giveBox() {
  const opts: ("moka" | "panettone" | "zampogna")[] = [];
  if (P.mount === "none") opts.push("moka", "panettone");
  if (P.zamp <= 0) opts.push("zampogna");
  sfx.box();
  burst(P.x + camX, P.y, CANDY, 30, 160, 100, 2, "star");
  flash = 0.2;
  flashColor = "#ffe9a8";
  if (!opts.length) {
    delivered += 100;
    popup(P.x + camX, P.y - 20, "+100", "#ffd34a");
    return;
  }
  const o = pick(opts);
  if (o === "moka") {
    P.mount = "moka";
    P.mountT = 4.2;
    sfx.moka();
    popup(P.x + camX, P.y - 26, "MOKA TURBO!", "#e6e8f0", true);
  } else if (o === "panettone") {
    P.mount = "panettone";
    P.mountT = 16;
    sfx.puff();
    popup(P.x + camX, P.y - 26, "PANETTONE VOLANTE!", "#f3cf6a", true);
  } else {
    P.zamp = 9;
    setZampogna(true);
    popup(P.x + camX, P.y - 26, "ZAMPOGNA MAGNETICA!", "#62e08a", true);
  }
}

function deliver(c: Chimney) {
  c.state = "done";
  c.puff = 1;
  if (sack <= 0) {
    popup(c.x, ROOF - 40, "SACCO VUOTO", "#a9a3c8");
    return;
  }
  streak = Math.min(streak + 1, 9);
  const pts = sack * 10 * streak;
  delivered += pts;
  deliveries++;
  sfx.deliver(streak);
  for (let i = 0; i < Math.min(sack, 30); i++)
    parts.push({ x: P.x + camX - 6, y: P.y, vx: (c.x - (P.x + camX)) * 1.4 + rand(-30, 30), vy: rand(-200, -80), life: 0.7, max: 0.7, color: pick(CANDY), size: 3, grav: 520, kind: "candy" });
  popup(c.x, ROOF - 46, `+${pts}`, "#ffd34a", true);
  if (streak > 1) popup(c.x, ROOF - 62, `CONSEGNA x${streak}`, "#62e08a");
  else popup(c.x, ROOF - 62, "CONSEGNATO!", "#62e08a");
  firework(c.x, ROOF - 70);
  shake = Math.max(shake, 0.12);
  sack = 0;
}

// ---------- update ----------
function update(dt: number) {
  clock += dt;
  if (hitstop > 0) {
    hitstop -= dt;
    return;
  }
  if (state === "title") {
    autopilot = true;
    if (pressQueued) {
      // tocco o tasto fuori dal form: si gioca col nick che c'è
      pressQueued = false;
      startGame();
      return;
    }
    simulate(dt);
    return;
  }
  if (state === "over") {
    overDelay -= dt;
    updateFx(dt);
    if (pressQueued && overDelay <= 0) {
      initAudio();
      startGame();
    }
    pressQueued = false;
    return;
  }
  if (paused) return;
  simulate(dt);
}

function simulate(dt: number) {
  const playing = state === "play";
  // velocità: cresce con la distanza, la moka la raddoppia
  speed = 120 + Math.min(180, dist * 0.055);
  speedMul = lerp(speedMul, P.mount === "moka" ? 2.1 : 1, 1 - Math.exp(-dt * 4));
  let vx = speed * speedMul;
  if (state === "dying") {
    P.dvx = Math.max(0, P.dvx - (P.ground ? 260 : 60) * dt);
    vx = P.dvx;
  }
  camX += vx * dt;
  dist = camX / 10;
  boxCooldown -= vx * dt;
  setTempo(clamp(dist / 3000, 0, 1));

  // cambio città
  const zi = zoneIdx(dist);
  if (zi !== lastZone) {
    lastZone = zi;
    if (playing) {
      banner = 3;
      bannerText = zoneOf(dist).name;
      sfx.zone();
    }
  }
  banner -= dt;

  // giocatore
  const h = held() || (autopilot && autoHold());
  const edge = pressQueued;
  pressQueued = false;
  if (playing || state === "title") updatePlayer(dt, h, edge);
  else updateDying(dt);

  // mondo
  if (state !== "dying" || P.dvx > 0) fillWorld();
  const px = P.x + camX;
  const hitR = P.mount === "panettone" ? 11 : P.mount === "moka" ? 9 : 6;
  const hcx = px + 1;
  const hcy = P.mount === "panettone" ? P.y - 6 : P.y + (P.mount === "moka" ? 4 : 0);
  const canHit = playing && !autopilot;

  for (const l of lights) {
    if (l.dead > 0) {
      l.dead -= dt;
      continue;
    }
    l.ang += l.spin * dt;
    if (l.x < camX - 80 || l.x > camX + VW + 80) continue;
    const ax = l.x - (Math.cos(l.ang) * l.len) / 2;
    const ay = l.y - (Math.sin(l.ang) * l.len) / 2;
    const bx = l.x + (Math.cos(l.ang) * l.len) / 2;
    const by = l.y + (Math.sin(l.ang) * l.len) / 2;
    const d = segDist(hcx, hcy, ax, ay, bx, by);
    if (canHit && d < hitR + 3) {
      if (P.mount === "moka") {
        l.dead = 99;
        burst(l.x, l.y, CANDY, 30, 180, 200, 2, "star");
        sfx.zap();
        shake = 0.2;
        delivered += 25;
        popup(l.x, l.y - 10, "+25", "#ffd34a");
      } else hit("zap");
    } else if (d < hitR + 13) l.near = true;
    if (canHit && !l.done && l.near && Math.max(ax, bx) < hcx - 12) {
      l.done = true;
      nearMiss(hcx, hcy);
    }
  }
  lights = lights.filter((l) => l.x > camX - 120);

  // razzi di capodanno
  if (playing && !autopilot && dist > 120) {
    rocketT -= dt;
    if (rocketT <= 0) {
      const n = D() > 0.5 && rnd() < 0.4 ? rint(2, 3) : 1;
      for (let i = 0; i < n; i++)
        rockets.push({ y: n > 1 ? lerp(bandTop() + 16, bandBot() - 10, i / (n - 1)) : P.y, t: -i * 0.25, phase: "warn", x: VW + 30, near: false, dead: false });
      rocketT = rand(4.5, 8) - D() * 2.5;
    }
  }
  for (const r of rockets) {
    r.t += dt;
    if (r.phase === "warn") {
      if (r.t > 0 && rockets.length === 1) r.y = lerp(r.y, P.y, 1 - Math.exp(-dt * 3));
      if (r.t > 0 && Math.floor(r.t * 5) !== Math.floor((r.t - dt) * 5)) sfx.warn();
      if (r.t > 1.4) {
        r.phase = "lock";
        r.t = 0;
        sfx.lock();
      }
    } else if (r.phase === "lock") {
      if (r.t > 0.45) {
        r.phase = "fly";
        r.t = 0;
        sfx.rocket();
      }
    } else {
      r.x -= (vx + 260) * dt;
      if (rnd() < 0.9) parts.push({ x: r.x + camX + 10, y: r.y + rand(-1, 1), vx: rand(20, 60), vy: rand(-20, 20), life: 0.4, max: 0.4, color: pick(FIRE), size: rnd() < 0.3 ? 2 : 1, grav: 40, kind: "sq" });
      const dx = r.x - P.x;
      const dy = r.y - hcy;
      if (canHit && !r.dead && Math.abs(dx) < hitR + 6 && Math.abs(dy) < hitR + 2) {
        if (P.mount === "moka") {
          r.dead = true;
          firework(r.x + camX, r.y);
          sfx.boom();
          delivered += 25;
        } else hit("boom");
      }
      if (Math.abs(dx) < 20 && Math.abs(dy) < hitR + 16) r.near = true;
      if (canHit && r.near && !r.dead && dx < -20) {
        r.near = false;
        r.dead = true;
        nearMiss(hcx, hcy);
      }
      if (r.x < -40 && !r.dead) {
        r.dead = true;
      }
    }
  }
  rockets = rockets.filter((r) => r.x > -40);

  for (const dr of drones) {
    dr.t += dt;
    dr.y = dr.y0 + Math.sin(dr.t * dr.freq) * dr.amp;
    if (dr.dead) continue;
    const dx = dr.x - hcx;
    const dy = dr.y - hcy;
    if (canHit && Math.abs(dx) < hitR + 8 && Math.abs(dy) < hitR + 4) {
      if (P.mount === "moka") {
        dr.dead = true;
        burst(dr.x, dr.y, ["#2a2a3a", "#c0c4d0", "#ff4d5e"], 25, 160, 400);
        sfx.boom();
        delivered += 25;
      } else hit("drone");
    } else if (Math.abs(dx) < 22 && Math.abs(dy) < hitR + 14) dr.near = true;
    if (canHit && dr.near && !dr.done && dx < -20) {
      dr.done = true;
      nearMiss(hcx, hcy);
    }
  }
  drones = drones.filter((d) => d.x > camX - 60);

  // caramelle (calamita con zampogna o moka)
  const mag = P.zamp > 0 ? 95 : P.mount === "moka" ? 55 : 0;
  for (const c of candies) {
    if (c.taken) continue;
    const dx = hcx - c.x;
    const dy = hcy - c.y;
    const d2 = dx * dx + dy * dy;
    if (mag && d2 < mag * mag) c.magnet = true;
    if (c.magnet) {
      const d = Math.sqrt(d2) || 1;
      c.x += (dx / d) * 360 * dt + vx * dt * 0.8;
      c.y += (dy / d) * 360 * dt;
    }
    if (state !== "dying" && d2 < (hitR + 6) * (hitR + 6)) {
      c.taken = true;
      if (autopilot) continue;
      sack++;
      candiesTotal++;
      if (sack === 30 || sack === 60) popup(hcx, hcy - 20, sack === 30 ? "IL SACCO PESA!" : "SACCO STRAPIENO!", "#ff8a8a");
      sfx.candy();
      parts.push({ x: c.x, y: c.y, vx: 0, vy: -30, life: 0.25, max: 0.25, color: "#ffffff", size: 6, grav: 0, kind: "star" });
    }
  }
  candies = candies.filter((c) => !c.taken && c.x > camX - 30);

  for (const b of boxes) {
    if (b.taken) continue;
    if (Math.abs(b.x - hcx) < hitR + 8 && Math.abs(b.y - hcy) < hitR + 8 && state === "play" && !autopilot) {
      b.taken = true;
      giveBox();
    }
  }
  boxes = boxes.filter((b) => !b.taken && b.x > camX - 30);

  // camini: si consegna passando basso sopra
  for (const c of chimneys) {
    c.puff = Math.max(0, c.puff - dt);
    if (c.state !== "wait" || !playing || autopilot) continue;
    if (px >= c.x) {
      const low = hcy + 10 >= ROOF - 58;
      if (low) deliver(c);
      else {
        c.state = "missed";
        if (sack > 0 && streak > 0) {
          popup(c.x, ROOF - 40, "CAMINO SALTATO", "#ff8a8a");
          sfx.miss();
        }
        streak = 0;
      }
    }
  }
  chimneys = chimneys.filter((c) => c.x > camX - 60);
  houses = houses.filter((hh) => hh.x + hh.w > camX - 40);

  updateFx(dt);
}

function autoHold() {
  // pilota automatico per il titolo: ondeggia tra le luminarie
  const target = lerp(bandTop() + 40, ROOF - 30, 0.5 + 0.45 * Math.sin(clock * 0.9));
  return P.y > target;
}

function nearMiss(x: number, y: number) {
  delivered += 10;
  sfx.nearMiss();
  popup(x, y - 18, pick(NEAR_WORDS), "#9fe0ff");
}

function updatePlayer(dt: number, h: boolean, edge: boolean) {
  P.inv = Math.max(0, P.inv - dt);
  if (P.zamp > 0) {
    P.zamp -= dt;
    if (P.zamp <= 0) setZampogna(false);
    if (rnd() < dt * 6) parts.push({ x: P.x + camX - 4, y: P.y - 6, vx: rand(-40, 10), vy: rand(-40, -20), life: 1, max: 1, color: pick(["#62e08a", "#ffd34a", "#ffffff"]), size: 1, grav: -10, kind: "note" });
  }
  if (P.mount !== "none") {
    P.mountT -= dt;
    if (P.mountT <= 0) {
      if (P.mount === "panettone") {
        sfx.pop();
        burst(P.x + camX, P.y - 16, ["#a8561f", "#f3cf6a", "#3a1630"], 30, 160, 300);
      } else burst(P.x + camX, P.y, ["#e6e8f0", "#a9adbd", "#ffffff"], 20, 120, 100);
      P.mount = "none";
      P.inv = 1;
    }
  }
  const n = Math.min(sack, 60);
  let grav = 760 + n * 4;
  let up = 1000 - n * 6.5;
  let maxUp = 230 - n * 1.3;
  let maxDown = 300;
  let bottom = 9;
  let top = 10;
  if (P.mount === "moka") {
    grav = 560;
    up = 980;
    maxUp = 240;
    bottom = 16;
    top = 10;
  }
  if (P.mount === "panettone") {
    grav = 300;
    maxDown = 110;
    bottom = 12;
    top = 30;
    if (edge) {
      P.vy = -150 - (P.vy > 0 ? 0 : 20);
      sfx.puff();
      for (let i = 0; i < 8; i++) parts.push({ x: P.x + camX, y: P.y - 22, vx: rand(-30, 30), vy: rand(-60, -20), life: 0.5, max: 0.5, color: pick(FIRE), size: 2, grav: -40, kind: "sq" });
    }
  }
  const thrusting = h && P.mount !== "panettone";
  if (thrusting) P.vy -= up * dt;
  P.vy += grav * dt * (thrusting ? 0.4 : 1);
  P.vy = clamp(P.vy, -maxUp, maxDown);
  P.y += P.vy * dt;
  const wasGround = P.ground;
  P.ground = false;
  if (P.y > ROOF - bottom) {
    if (!wasGround && P.vy > 120) {
      P.sx = 1.3;
      P.sy = 0.72;
      sfx.thud();
      for (let i = 0; i < 8; i++) parts.push({ x: P.x + camX + rand(-8, 8), y: ROOF - 1, vx: rand(-80, 30), vy: rand(-50, -10), life: 0.4, max: 0.4, color: "#e9eef8", size: 1, grav: 200, kind: "sq" });
    }
    P.y = ROOF - bottom;
    P.vy = 0;
    P.ground = true;
  }
  if (P.y < CEIL + top) {
    P.y = CEIL + top;
    P.vy = Math.max(P.vy, 0);
  }
  if (state === "play" && !autopilot) {
    if (thrusting !== wasHeld) thrust(thrusting, P.mount === "moka" ? 1.4 : 1 - n * 0.004);
    wasHeld = thrusting;
  }
  // squash & stretch tornano a 1, inclinazione dalla velocità
  P.sx = lerp(P.sx, 1 + clamp(-P.vy / 1400, -0.08, 0.1), 1 - Math.exp(-dt * 12));
  P.sy = lerp(P.sy, 1 + clamp(P.vy / 1400, -0.1, 0.12) * -1, 1 - Math.exp(-dt * 12));
  P.rot = lerp(P.rot, clamp(P.vy / 900, -0.25, 0.3), 1 - Math.exp(-dt * 10));

  // scia di fuoco e stelline dalla saggina
  const wx = P.x + camX;
  if (P.mount === "none") {
    const bx = wx - 12;
    const by = P.y + 4;
    const k = thrusting ? 3 : P.ground ? 1 : 0;
    for (let i = 0; i < k; i++)
      parts.push({ x: bx, y: by + rand(-2, 2), vx: rand(-90, -30), vy: thrusting ? rand(40, 110) : rand(-20, 10), life: rand(0.2, 0.45), max: 0.45, color: pick(FIRE), size: rnd() < 0.4 ? 2 : 1, grav: 60, kind: "sq" });
    if (thrusting && rnd() < 0.25) parts.push({ x: bx, y: by, vx: rand(-60, -20), vy: rand(20, 80), life: 0.6, max: 0.6, color: pick(CANDY), size: 3, grav: 30, kind: "star" });
    if (P.ground && rnd() < 0.4) parts.push({ x: bx + 4, y: ROOF - 1, vx: rand(-120, -40), vy: rand(-60, -20), life: 0.3, max: 0.3, color: "#fff6c2", size: 1, grav: 300, kind: "sq" });
  } else if (P.mount === "moka") {
    for (let i = 0; i < (thrusting ? 3 : 1); i++)
      parts.push({ x: wx + rand(-3, 3), y: P.y + 18, vx: rand(-80, -30), vy: rand(60, 140), life: 0.35, max: 0.35, color: pick(["#7ab8ff", "#3a6aff", "#ffffff"]), size: 2, grav: 0, kind: "sq" });
    if (rnd() < 0.5) parts.push({ x: wx + 8, y: P.y - 2, vx: rand(-60, -20), vy: rand(-40, -10), life: 0.8, max: 0.8, color: "#ffffff", size: 3, grav: -30, kind: "smoke" });
  }
}

function updateDying(dt: number) {
  P.dyingT += dt;
  P.vy += 700 * dt;
  P.y += P.vy * dt;
  P.rot += P.spin * dt;
  if (P.y > ROOF - 7) {
    P.y = ROOF - 7;
    if (Math.abs(P.vy) > 80) {
      P.vy = -P.vy * 0.45;
      P.spin *= 0.6;
      sfx.thud();
      shake = Math.max(shake, 0.15);
      burst(P.x + camX, ROOF - 2, ["#e9eef8", "#c9a27a"], 10, 80, 300, 1);
    } else {
      P.vy = 0;
      P.spin = 0;
      P.rot = lerp(P.rot, Math.PI * 0.5 * Math.sign(Math.sin(P.rot) || 1), 0.2);
    }
    P.ground = true;
    if (rnd() < 0.5 && P.dvx > 20) parts.push({ x: P.x + camX, y: ROOF - 1, vx: rand(-60, 0), vy: rand(-60, -20), life: 0.3, max: 0.3, color: "#fff6c2", size: 1, grav: 300, kind: "sq" });
  } else P.ground = false;
  if (P.dvx <= 0 && P.ground && P.dyingT > 1) {
    P.dyingT = -99;
    setTimeout(gameOver, 500);
  }
}

function updateFx(dt: number) {
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt);
  for (const p of parts) {
    p.life -= dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  parts = parts.filter((p) => p.life > 0);
  if (parts.length > 900) parts.splice(0, parts.length - 900);
  for (const p of popups) p.t += dt;
  popups = popups.filter((p) => p.t < 1.3);
  for (const f of flakes) {
    f.y += (14 + f.s * 26) * dt;
    f.x -= (speed * speedMul * 0.12 * f.s + Math.sin(clock + f.d) * 6) * dt;
    if (f.y > VH) {
      f.y = -2;
      f.x = rand(0, VW + 40);
    }
    if (f.x < -2) f.x += VW + 4;
  }
}

function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

// ---------- disegno: testo ----------
function text(str: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "left", outline = INK) {
  g.font = `${size}px ${FONT}`;
  g.textAlign = align;
  g.textBaseline = "top";
  g.fillStyle = outline;
  const o = size >= 16 ? 2 : 1;
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [o, o], [-o, o], [o, -o], [-o, -o], [0, o + 1], [o, o + 1]])
    g.fillText(str, Math.round(x) + dx, Math.round(y) + dy);
  g.fillStyle = color;
  g.fillText(str, Math.round(x), Math.round(y));
}
function waveText(str: string, cx: number, y: number, size: number, colors: string[], wave = 2) {
  g.font = `${size}px ${FONT}`;
  const w = g.measureText(str).width;
  let x = cx - w / 2;
  for (let i = 0; i < str.length; i++) {
    const cw = g.measureText(str[i]).width;
    text(str[i], x, y + Math.sin(clock * 6 + i * 0.7) * wave, size, colors[i % colors.length]);
    x += cw;
  }
}

// ---------- disegno: sfondo ----------
function zoneBlend() {
  // dissolvenza tra città negli ultimi 40 metri
  const zi = zoneIdx(dist);
  const into = dist - zi * ZONE_M;
  const z = ZONES[zi % ZONES.length];
  const prev = ZONES[(zi + ZONES.length - 1) % ZONES.length];
  const t = zi === 0 ? 1 : clamp(into / 40, 0, 1);
  return { z, prev, t };
}

function drawSky() {
  const { z, prev, t } = zoneBlend();
  const grad = g.createLinearGradient(0, 0, 0, ROOF);
  grad.addColorStop(0, mixHex(prev.sky[0], z.sky[0], t));
  grad.addColorStop(0.55, mixHex(prev.sky[1], z.sky[1], t));
  grad.addColorStop(1, mixHex(prev.sky[2], z.sky[2], t));
  g.fillStyle = grad;
  g.fillRect(0, 0, VW, VH);
  // stelle
  for (let i = 0; i < 60; i++) {
    const sx = ((hash(i) * (VW + 40) - camX * 0.02) % (VW + 40) + VW + 40) % (VW + 40);
    const sy = hash(i + 50) * (ROOF - 80);
    const tw = Math.sin(clock * (1.5 + hash(i + 7) * 3) + i) > 0.5;
    g.fillStyle = tw ? "#ffffff" : "rgba(255,255,255,0.4)";
    g.fillRect(Math.round(sx), Math.round(sy), 1, 1);
    if (tw && hash(i + 3) > 0.85) {
      g.fillStyle = "rgba(255,255,255,0.5)";
      g.fillRect(Math.round(sx) - 1, Math.round(sy), 3, 1);
      g.fillRect(Math.round(sx), Math.round(sy) - 1, 1, 3);
    }
  }
  // luna con alone
  const mx = VW - 56;
  const my = 50;
  const halo = g.createRadialGradient(mx, my, 10, mx, my, 50);
  halo.addColorStop(0, "rgba(255,240,200,0.25)");
  halo.addColorStop(1, "rgba(255,240,200,0)");
  g.fillStyle = halo;
  g.fillRect(mx - 50, my - 50, 100, 100);
  g.fillStyle = "#fff1c8";
  domeRows(g, mx, my, 14, 1);
  g.save();
  g.translate(0, 2 * my);
  g.scale(1, -1);
  domeRows(g, mx, my, 14, 1);
  g.restore();
  g.fillStyle = "#e8d6a6";
  g.fillRect(mx - 6, my - 6, 4, 3);
  g.fillRect(mx + 3, my + 2, 5, 4);
  g.fillRect(mx - 3, my + 6, 3, 2);
  // sagoma che attraversa la luna ogni tanto: un'altra befana?
  const ct = (clock * 0.07) % 1;
  if (ct < 0.12) {
    const bx = mx + 40 - ct * 700;
    g.fillStyle = INK;
    g.fillRect(Math.round(bx), my + 3, 10, 1);
    g.fillRect(Math.round(bx) + 4, my, 3, 3);
    g.fillRect(Math.round(bx) + 5, my - 2, 2, 2);
  }
}

function drawLayer(kind: "far" | "mid", factor: number, w: number, yOff: number) {
  const { z, prev, t } = zoneBlend();
  const zi = zoneIdx(dist);
  // il monumento (x=330 nello strato lontano) entra da destra poco dopo l'arrivo in città
  const scroll = (start: number) => (kind === "far" ? (camX - start) * factor + 330 - VW * 1.05 : camX * factor);
  const draw = (zz: Zone, a: number, start: number) => {
    if (a <= 0) return;
    g.globalAlpha = a;
    const c = layer(kind, zz);
    const off = Math.round(-(((scroll(start) % w) + w) % w));
    for (let x = off; x < VW; x += w) g.drawImage(c, x, yOff);
  };
  if (t < 1) draw(prev, 1, (zi - 1) * ZONE_M * 10);
  draw(z, t, zi * ZONE_M * 10);
  g.globalAlpha = 1;
}

function drawFog() {
  const f = g.createLinearGradient(0, ROOF - 60, 0, ROOF + 4);
  f.addColorStop(0, "rgba(160,150,220,0)");
  f.addColorStop(1, "rgba(160,150,220,0.18)");
  g.fillStyle = f;
  g.fillRect(0, ROOF - 60, VW, 64);
}

// fumo del Vesuvio e dell'Etna, vivo
function drawVolcanoSmoke() {
  const { z, t } = zoneBlend();
  if (z.land !== "napoli" && z.land !== "sicilia") return;
  const sc = (camX - zoneIdx(dist) * ZONE_M * 10) * 0.12 + 330 - VW * 1.05;
  const off = -(((sc % FAR_W) + FAR_W) % FAR_W);
  const cx = off + 330;
  const top = ROOF - 6 - (z.land === "napoli" ? 90 : 100);
  g.globalAlpha = 0.35 * t;
  for (let x = cx; x < VW + FAR_W; x += FAR_W) {
    for (let i = 0; i < 6; i++) {
      const k = (clock * 0.25 + i / 6) % 1;
      g.fillStyle = z.land === "sicilia" ? "#5a3040" : "#4a4a70";
      const r = 4 + k * 14;
      g.fillRect(Math.round(x - r + k * 30), Math.round(top - k * 50), Math.round(r * 2), Math.round(r));
    }
  }
  g.globalAlpha = 1;
}

function drawHouses() {
  for (const h of houses) {
    const x = Math.round(h.x - camX);
    if (x > VW || x + h.w < 0) continue;
    const z = zoneOf((h.x + h.w / 2) / 10);
    // facciata
    g.fillStyle = h.wall;
    g.fillRect(x, ROOF + 6, h.w, VH - ROOF);
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(x + h.w - 3, ROOF + 6, 3, VH - ROOF);
    g.fillRect(x, ROOF + 6, h.w, 2);
    // finestre con persiane verdi e luce calda
    for (let wy = ROOF + 12; wy < VH - 8; wy += 24)
    for (let wx = x + 7; wx < x + h.w - 10; wx += 16) {
      const lit = hash(h.seed + wx - x + wy * 0.37) > 0.35;
      g.fillStyle = "#2f6a45";
      g.fillRect(wx - 3, wy, 3, 10);
      g.fillRect(wx + 6, wy, 3, 10);
      g.fillStyle = lit ? "#ffd27a" : "#2a2440";
      g.fillRect(wx, wy, 6, 10);
      if (lit) {
        g.fillStyle = "#ffeec0";
        g.fillRect(wx + 1, wy + 1, 2, 3);
        g.fillStyle = "#c98a46";
        g.fillRect(wx, wy + 5, 6, 1);
        g.fillRect(wx + 3, wy, 1, 10);
      }
      if (h.style === 1 && hash(h.seed + wx) > 0.5) {
        // ghirlanda
        g.fillStyle = "#2f8a45";
        g.fillRect(wx + 1, wy - 4, 4, 3);
        g.fillStyle = "#d8343f";
        g.fillRect(wx + 2, wy - 3, 2, 1);
      }
      g.fillStyle = "rgba(0,0,0,0.15)";
      g.fillRect(wx - 3, wy + 10, 12, 2);
    }
    // tetto di coppi
    g.fillStyle = z.roof;
    g.fillRect(x, ROOF, h.w, 7);
    g.fillStyle = "rgba(0,0,0,0.25)";
    for (let k = 0; k < h.w; k += 4) g.fillRect(x + k, ROOF + 2 + ((k / 4) % 2), 1, 5);
    g.fillRect(x, ROOF + 6, h.w, 1);
    // neve sul colmo
    g.fillStyle = "#eef3ff";
    g.fillRect(x, ROOF - 1, h.w, 2);
    for (let k = 0; k < h.w; k += 5) if (hash(h.seed + k) > 0.5) g.fillRect(x + k, ROOF + 1, 2, 1 + Math.floor(hash(h.seed + k * 2) * 2));
    g.fillStyle = INK;
    g.fillRect(x, ROOF - 2, h.w, 1);
    // antenna o comignolo piccolo
    if (h.style === 2) {
      const ax = x + Math.floor(h.w * 0.7);
      g.fillStyle = "#3a3550";
      g.fillRect(ax, ROOF - 16, 1, 15);
      g.fillRect(ax - 5, ROOF - 14, 11, 1);
      g.fillRect(ax - 3, ROOF - 10, 7, 1);
    } else if (h.style === 3) {
      const ax = x + Math.floor(h.w * 0.3);
      g.fillStyle = "#6a4a4a";
      g.fillRect(ax, ROOF - 7, 5, 6);
      g.fillStyle = "#3a2830";
      g.fillRect(ax - 1, ROOF - 8, 7, 2);
    }
  }
}

function drawChimneys() {
  for (const c of chimneys) {
    const x = Math.round(c.x - camX);
    if (x < -30 || x > VW + 30) continue;
    const top = ROOF - 16;
    // fascio di luce e freccia che invitano a scendere
    if (c.state === "wait" && state !== "title") {
      const a = 0.18 + Math.sin(clock * 6) * 0.06;
      const beam = g.createLinearGradient(0, top - 70, 0, top);
      beam.addColorStop(0, "rgba(255,220,120,0)");
      beam.addColorStop(1, `rgba(255,220,120,${a})`);
      g.fillStyle = beam;
      g.fillRect(x - 9, top - 70, 18, 70);
      const ay = top - 44 + Math.round(Math.abs(Math.sin(clock * 5)) * 6);
      g.fillStyle = INK;
      g.fillRect(x - 4, ay - 1, 9, 5);
      g.fillRect(x - 2, ay + 4, 5, 3);
      g.fillStyle = "#ffd34a";
      g.fillRect(x - 3, ay, 7, 3);
      g.fillRect(x - 1, ay + 3, 3, 2);
      g.fillRect(x, ay + 5, 1, 1);
    }
    // camino di mattoni
    g.fillStyle = INK;
    g.fillRect(x - 7, top - 1, 14, 17);
    g.fillStyle = "#a8483a";
    g.fillRect(x - 6, top + 2, 12, 14);
    g.fillStyle = "#7a2e2a";
    for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) g.fillRect(x - 6 + k * 4 + (r % 2) * 2, top + 4 + r * 3, 1, 2);
    g.fillRect(x - 6, top + 6, 12, 1);
    g.fillRect(x - 6, top + 9, 12, 1);
    g.fillRect(x - 6, top + 12, 12, 1);
    g.fillStyle = "#cfc6d8";
    g.fillRect(x - 8, top, 16, 3);
    g.fillStyle = "#eef3ff";
    g.fillRect(x - 8, top - 1, 16, 1);
    // calza appesa
    const sw = Math.round(Math.sin(clock * 3 + c.x) * 1);
    g.fillStyle = INK;
    g.fillRect(x + 6 + sw, top + 3, 6, 10);
    g.fillRect(x + 2 + sw, top + 10, 8, 4);
    g.fillStyle = c.state === "done" ? "#62e08a" : "#d8343f";
    g.fillRect(x + 7 + sw, top + 6, 4, 6);
    g.fillRect(x + 3 + sw, top + 11, 7, 2);
    g.fillStyle = "#ffffff";
    g.fillRect(x + 7 + sw, top + 4, 4, 2);
    if (c.state === "done") {
      // calza piena: spunta un bastoncino di zucchero
      g.fillStyle = "#ffffff";
      g.fillRect(x + 9 + sw, top, 1, 4);
      g.fillStyle = "#ff4d5e";
      g.fillRect(x + 9 + sw, top + 1, 1, 1);
    }
    if (c.puff > 0 && rnd() < 0.5) parts.push({ x: c.x, y: top - 2, vx: rand(-20, 10), vy: rand(-50, -30), life: 0.9, max: 0.9, color: "#d8d4e8", size: 4, grav: -10, kind: "smoke" });
  }
}

// ---------- disegno: ostacoli e oggetti ----------
function drawLights() {
  for (const l of lights) {
    if (l.dead > 0) continue;
    const cx = l.x - camX;
    if (cx < -80 || cx > VW + 80) continue;
    const ca = Math.cos(l.ang);
    const sa = Math.sin(l.ang);
    const ax = cx - (ca * l.len) / 2;
    const ay = l.y - (sa * l.len) / 2;
    const bx = cx + (ca * l.len) / 2;
    const by = l.y + (sa * l.len) / 2;
    // bagliore elettrico
    g.save();
    g.globalCompositeOperation = "lighter";
    g.strokeStyle = "rgba(120,200,255,0.16)";
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.stroke();
    // archi elettrici
    g.strokeStyle = Math.floor(clock * 30) % 2 ? "#e8f6ff" : "#7fd0ff";
    g.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      g.moveTo(ax, ay);
      const segs = Math.max(3, Math.floor(l.len / 7));
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const j = (hash(Math.floor(clock * 24) + i * 7 + k * 31 + l.x) - 0.5) * 6;
        g.lineTo(ax + (bx - ax) * t - sa * j, ay + (by - ay) * t + ca * j);
      }
      g.lineTo(bx, by);
      g.stroke();
    }
    g.restore();
    // filo e lampadine colorate
    g.strokeStyle = INK;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(Math.round(ax), Math.round(ay));
    g.lineTo(Math.round(bx), Math.round(by));
    g.stroke();
    const n = Math.max(2, Math.floor(l.len / 7));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const lx = Math.round(ax + (bx - ax) * t);
      const ly = Math.round(ay + (by - ay) * t);
      const on = (Math.floor(clock * 8) + i) % 3 !== 0;
      const col = CANDY[(i + Math.floor(l.x)) % 5];
      g.fillStyle = INK;
      g.fillRect(lx - 2, ly - 2, 4, 4);
      g.fillStyle = on ? col : "#4a4060";
      g.fillRect(lx - 1, ly - 1, 2, 2);
      if (on) {
        g.globalAlpha = 0.35;
        g.fillRect(lx - 3, ly - 3, 6, 6);
        g.globalAlpha = 1;
      }
    }
    // stelle di metallo agli estremi
    for (const [ex, ey] of [[ax, ay], [bx, by]]) drawStar(Math.round(ex), Math.round(ey), "#ffd34a");
  }
}
function drawStar(x: number, y: number, col: string) {
  g.fillStyle = INK;
  g.fillRect(x - 4, y - 1, 9, 3);
  g.fillRect(x - 1, y - 4, 3, 9);
  g.fillRect(x - 2, y - 2, 5, 5);
  g.fillStyle = col;
  g.fillRect(x - 3, y, 7, 1);
  g.fillRect(x, y - 3, 1, 7);
  g.fillRect(x - 1, y - 1, 3, 3);
  g.fillStyle = "#fff6c2";
  g.fillRect(x, y - 1, 1, 1);
}

function drawRockets() {
  for (const r of rockets) {
    if (r.phase === "warn" || r.phase === "lock") {
      if (r.t < 0) continue;
      const blink = r.phase === "lock" ? Math.floor(clock * 16) % 2 : Math.floor(clock * 6) % 2;
      const x = VW - 14;
      const y = Math.round(r.y);
      g.fillStyle = INK;
      g.fillRect(x - 7, y - 7, 14, 14);
      g.fillStyle = r.phase === "lock" ? (blink ? "#ff4d5e" : "#ffd34a") : blink ? "#ffd34a" : "#c98a2a";
      g.fillRect(x - 6, y - 6, 12, 12);
      g.fillStyle = INK;
      g.fillRect(x - 1, y - 4, 2, 5);
      g.fillRect(x - 1, y + 2, 2, 2);
      // razzo che spunta dal bordo
      if (r.phase === "lock") {
        g.fillStyle = "#ff4d5e";
        g.fillRect(VW - 4, y - 2, 4, 4);
      }
      continue;
    }
    if (r.dead && r.x > P.x) continue;
    const x = Math.round(r.x);
    const y = Math.round(r.y);
    // razzo di capodanno: cono, corpo a strisce, bastoncino
    g.fillStyle = INK;
    g.fillRect(x - 4, y - 3, 14, 7);
    g.fillRect(x - 7, y - 1, 3, 3);
    g.fillStyle = "#d8343f";
    g.fillRect(x - 1, y - 2, 10, 5);
    g.fillStyle = "#ffffff";
    g.fillRect(x + 2, y - 2, 2, 5);
    g.fillRect(x + 6, y - 2, 1, 5);
    g.fillStyle = "#ffd34a";
    g.fillRect(x - 4, y - 1, 3, 3);
    g.fillRect(x - 6, y, 2, 1);
    g.fillStyle = "#b07a3a";
    g.fillRect(x + 10, y + 1, 14, 1);
    // fiammata
    g.fillStyle = pick(FIRE);
    g.fillRect(x + 9, y - 1 + rint(0, 1), rint(3, 6), 2);
  }
}

function drawDrones() {
  for (const d of drones) {
    if (d.dead) continue;
    const x = Math.round(d.x - camX);
    const y = Math.round(d.y);
    if (x < -30 || x > VW + 30) continue;
    const blade = Math.floor(clock * 30) % 2;
    g.fillStyle = INK;
    g.fillRect(x - 10, y - 4, 20, 6);
    g.fillRect(x - 12, y - 7, 6, 1);
    g.fillRect(x + 6, y - 7, 6, 1);
    g.fillStyle = "#c0c4d0";
    g.fillRect(x - 9, y - 3, 18, 4);
    g.fillStyle = "#8a8ea0";
    g.fillRect(x - 9, y, 18, 1);
    g.fillStyle = "#e9eef8";
    g.fillRect(x - 13 + blade * 2, y - 8, 6 - blade * 2, 1);
    g.fillRect(x + 7, y - 8, 6 - blade * 2, 1);
    g.fillStyle = "#3a3550";
    g.fillRect(x - 10, y - 7, 1, 3);
    g.fillRect(x + 9, y - 7, 1, 3);
    g.fillStyle = Math.floor(clock * 4) % 2 ? "#ff4d5e" : "#5a2030";
    g.fillRect(x + 6, y - 2, 2, 2);
    // pacco appeso
    g.fillStyle = INK;
    g.fillRect(x - 5, y + 2, 1, 4);
    g.fillRect(x + 4, y + 2, 1, 4);
    g.fillRect(x - 6, y + 5, 12, 8);
    g.fillStyle = "#c99a5a";
    g.fillRect(x - 5, y + 6, 10, 6);
    g.fillStyle = "#8a6a3a";
    g.fillRect(x - 5, y + 8, 10, 1);
  }
}

function drawCandy(x: number, y: number, c: number) {
  const col = CANDY[c % CANDY.length];
  g.fillStyle = INK;
  g.fillRect(x - 3, y - 3, 6, 6);
  g.fillRect(x - 6, y - 2, 3, 4);
  g.fillRect(x + 3, y - 2, 3, 4);
  g.fillStyle = col;
  g.fillRect(x - 2, y - 2, 4, 4);
  g.fillRect(x - 5, y - 1, 2, 2);
  g.fillRect(x + 3, y - 1, 2, 2);
  g.fillStyle = "rgba(255,255,255,0.8)";
  g.fillRect(x - 1, y - 2, 1, 1);
  g.fillStyle = "rgba(0,0,0,0.25)";
  g.fillRect(x, y + 1, 2, 1);
}
function drawCandies() {
  for (const c of candies) {
    const x = Math.round(c.x - camX);
    if (x < -10 || x > VW + 10) continue;
    drawCandy(x, Math.round(c.y + Math.sin(clock * 4 + c.x * 0.05) * 1.5), c.c);
  }
}
function drawBoxes() {
  for (const b of boxes) {
    const x = Math.round(b.x - camX);
    const y = Math.round(b.y + Math.sin(clock * 3) * 3);
    if (x < -20 || x > VW + 20) continue;
    g.save();
    g.globalCompositeOperation = "lighter";
    g.translate(x, y);
    g.rotate(clock * 1.5);
    g.fillStyle = "rgba(255,211,74,0.22)";
    for (let i = 0; i < 8; i++) {
      g.rotate(Math.PI / 4);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(18 + Math.sin(clock * 6 + i) * 3, -3);
      g.lineTo(18 + Math.sin(clock * 6 + i) * 3, 3);
      g.fill();
    }
    g.restore();
    g.fillStyle = INK;
    g.fillRect(x - 8, y - 6, 16, 14);
    g.fillRect(x - 9, y - 9, 18, 5);
    g.fillStyle = "#5ec8ff";
    g.fillRect(x - 7, y - 5, 14, 12);
    g.fillStyle = "#3a8ad0";
    g.fillRect(x + 3, y - 5, 4, 12);
    g.fillStyle = "#5ec8ff";
    g.fillRect(x - 8, y - 8, 16, 3);
    g.fillStyle = "#ff4d5e";
    g.fillRect(x - 1, y - 8, 3, 15);
    g.fillRect(x - 5, y - 12, 4, 3);
    g.fillRect(x + 2, y - 12, 4, 3);
    g.fillStyle = "#ffffff";
    if (Math.floor(clock * 3) % 2) g.fillRect(x - 6, y - 4, 2, 2);
  }
}

// ---------- disegno: la Befana ----------
function drawSack(x: number, y: number) {
  if (sack <= 0) return;
  const r = Math.min(9, 2 + Math.sqrt(sack) * 0.95);
  const cx = x - 8;
  const cy = y + 4 - r * 1.7; // poggia sul manico, dietro la schiena
  g.fillStyle = INK;
  domeRows(g, Math.round(cx), Math.round(cy + r + 1), Math.round(r + 1), 1);
  g.save();
  g.translate(0, 2 * Math.round(cy + r + 1));
  g.scale(1, -1);
  domeRows(g, Math.round(cx), Math.round(cy + r + 1), Math.round(r + 1), 0.7);
  g.restore();
  g.fillStyle = "#9a7448";
  domeRows(g, Math.round(cx), Math.round(cy + r), Math.round(r), 1);
  g.save();
  g.translate(0, 2 * Math.round(cy + r));
  g.scale(1, -1);
  domeRows(g, Math.round(cx), Math.round(cy + r), Math.round(r), 0.7);
  g.restore();
  g.fillStyle = "#c69a62";
  g.fillRect(Math.round(cx - r * 0.5), Math.round(cy + r * 0.3), 2, Math.max(1, Math.round(r * 0.6)));
  g.fillStyle = "#e0c08a";
  g.fillRect(Math.round(cx) + 1, Math.round(cy + r * 0.8), 3, 3);
  // caramelle che spuntano
  g.fillStyle = CANDY[Math.floor(clock * 2) % 5];
  g.fillRect(Math.round(cx) - 1, Math.round(cy - 1), 2, 2);
  g.fillStyle = CANDY[(Math.floor(clock * 2) + 2) % 5];
  g.fillRect(Math.round(cx) + 1, Math.round(cy), 2, 2);
}

function drawBefana(x: number, y: number, frame: FrameName, white = false) {
  const spr = white ? SPR.white[frame] : SPR.normal[frame];
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(P.rot);
  g.scale(P.sx, P.sy);
  g.drawImage(spr, -12, -SPRITE_H / 2);
  g.restore();
}

function drawPlayer() {
  if (state === "over" || COVER) return;
  const blink = P.inv > 0 && Math.floor(clock * 14) % 2 === 0;
  const x = P.x;
  const y = P.y;
  const frame: FrameName = state === "dying" ? "fall" : P.vy > 60 ? "fall" : Math.floor(clock * 8) % 2 ? "fly1" : "fly2";
  if (P.mount === "moka" && state !== "dying") {
    // moka sotto, fiamma blu del fornello che spinge
    g.save();
    g.translate(Math.round(x), Math.round(y + 8));
    g.rotate(P.rot * 0.5 + 0.15);
    g.drawImage(MOKA, -10, -6);
    g.restore();
    drawBefana(x, y - 8, frame);
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.25;
    g.fillStyle = "#ffffff";
    g.fillRect(x - 18 - rint(0, 10), y - 4, 10, 1);
    g.fillRect(x - 26 - rint(0, 10), y + 6, 14, 1);
    g.restore();
    return;
  }
  if (P.mount === "panettone" && state !== "dying") {
    const bob = Math.round(Math.sin(clock * 3) * 1);
    g.drawImage(PANETTONE, 0, 0, 30, 28, Math.round(x - 15), Math.round(y - 38 + bob), 30, 28);
    drawBefana(x, y - 4 + bob, "fly1");
    g.drawImage(PANETTONE, 0, 28, 30, 6, Math.round(x - 15), Math.round(y - 10 + bob + 8), 30, 6);
    return;
  }
  if (blink) return;
  drawBefana(x, y, frame);
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.rotate(P.rot);
  drawSack(0, 0);
  g.restore();
}

function drawFx() {
  for (const p of parts) {
    const x = Math.round(p.x - camX);
    const y = Math.round(p.y);
    if (x < -10 || x > VW + 10) continue;
    const a = clamp(p.life / p.max, 0, 1);
    g.globalAlpha = p.kind === "smoke" ? a * 0.5 : Math.min(1, a * 1.5);
    g.fillStyle = p.color;
    if (p.kind === "star") {
      const s = Math.max(1, Math.round(p.size * a));
      g.fillRect(x - s, y, s * 2 + 1, 1);
      g.fillRect(x, y - s, 1, s * 2 + 1);
    } else if (p.kind === "note") {
      g.fillRect(x, y, 1, 4);
      g.fillRect(x - 2, y + 3, 2, 2);
      g.fillRect(x + 1, y, 2, 1);
    } else if (p.kind === "candy") {
      g.fillRect(x - 1, y - 1, 3, 3);
      g.fillRect(x - 3, y, 2, 1);
      g.fillRect(x + 2, y, 2, 1);
    } else if (p.kind === "smoke") {
      const s = Math.round(p.size * (1.6 - a));
      g.fillRect(x - s, y - s, s * 2, s * 2);
    } else g.fillRect(x, y, p.size, p.size);
  }
  g.globalAlpha = 1;
  for (const p of popups) {
    const k = p.t / 1.3;
    const y = Math.max(30, p.y - k * 24);
    if (k > 0.75 && Math.floor(clock * 20) % 2) continue;
    let s = p.big && p.t < 0.12 ? 16 : 8;
    g.font = `${s}px ${FONT}`;
    if (s === 16 && g.measureText(p.text).width > VW - 8) {
      s = 8;
      g.font = `${s}px ${FONT}`;
    }
    const hw = g.measureText(p.text).width / 2 + 3;
    const x = clamp(p.x, hw, VW - hw);
    text(p.text, x, y, s, p.color, "center");
  }
}

function drawSnow() {
  for (const f of flakes) {
    g.fillStyle = f.s > 0.7 ? "#ffffff" : "rgba(255,255,255,0.6)";
    const s = f.s > 0.8 ? 2 : 1;
    g.fillRect(Math.round(f.x), Math.round(f.y), s, s);
  }
}

// ---------- HUD ----------
function drawIcon(b: { x: number; y: number; w: number; h: number }, kind: "mute" | "pause") {
  g.fillStyle = "rgba(11,13,38,0.6)";
  g.fillRect(b.x, b.y, b.w, b.h);
  g.fillStyle = "#f4ecd8";
  const x = b.x + 4;
  const y = b.y + 4;
  if (kind === "pause") {
    g.fillRect(x + 1, y, 2, 7);
    g.fillRect(x + 5, y, 2, 7);
  } else {
    g.fillRect(x, y + 2, 2, 3);
    g.fillRect(x + 2, y + 1, 1, 5);
    g.fillRect(x + 3, y, 1, 7);
    if (isMuted()) {
      g.fillStyle = "#ff4d5e";
      for (let i = 0; i < 4; i++) {
        g.fillRect(x + 4 + i, y + 1 + i, 1, 1);
        g.fillRect(x + 7 - i, y + 1 + i, 1, 1);
      }
    } else {
      g.fillRect(x + 5, y + 2, 1, 3);
      g.fillRect(x + 7, y + 1, 1, 5);
    }
  }
}

function drawHud() {
  text(String(score()), 6, 5, 8, "#ffffff");
  text(`${Math.floor(dist)} M`, 6, 15, 8, "#ffd34a");
  // sacco: quanto porta e quanto pesa
  const sx = VW - 46;
  const heavy = sack >= 40;
  const sackCol = sack === 0 ? "#a9a3c8" : heavy ? (Math.floor(clock * 4) % 2 ? "#ff8a8a" : "#ffffff") : "#ffffff";
  text(String(sack), sx, 5, 8, sackCol, "right");
  // icona sacco
  const ix = sx - 8 * String(sack).length - 12;
  g.fillStyle = INK;
  g.fillRect(ix - 1, 6, 9, 8);
  g.fillRect(ix + 1, 4, 5, 3);
  g.fillStyle = "#9a7448";
  g.fillRect(ix, 7, 7, 6);
  g.fillStyle = "#e0c08a";
  g.fillRect(ix + 2, 5, 3, 2);
  if (streak > 0) text(`x${streak}`, sx, 15, 8, "#62e08a", "right");
  drawIcon(btnPause(), "pause");
  drawIcon(btnMute(), "mute");
  // barre dei power-up
  let by = 26;
  const bar = (label: string, t: number, max: number, col: string) => {
    text(label, 6, by, 8, col);
    g.fillStyle = INK;
    g.fillRect(6, by + 10, 52, 4);
    g.fillStyle = col;
    g.fillRect(7, by + 11, Math.round(50 * clamp(t / max, 0, 1)), 2);
    by += 18;
  };
  if (P.mount === "moka") bar("MOKA", P.mountT, 4.2, "#e6e8f0");
  if (P.mount === "panettone") bar("PANETTONE", P.mountT, 16, "#f3cf6a");
  if (P.zamp > 0) bar("ZAMPOGNA", P.zamp, 9, "#62e08a");
  // città
  if (banner > 0 && state === "play") {
    const a = clamp(Math.min(banner, 3 - banner) * 3, 0, 1);
    g.globalAlpha = a;
    const y = Math.round(VH * 0.3 - (1 - a) * 8);
    text("BENVENUTA A", VW / 2, y, 8, "#ffd34a", "center");
    waveText(bannerText, VW / 2, y + 12, 16, ["#ffffff", "#f4ecd8"], 2);
    g.globalAlpha = 1;
  }
  // primo tutorial
  if (state === "play" && dist < 60) {
    const tip = isTouch ? "TIENI PREMUTO PER VOLARE" : "TIENI PREMUTO SPAZIO";
    if (Math.floor(clock * 2.5) % 2) text(tip, VW / 2, Math.round(VH * 0.3) + 38, 8, "#ffffff", "center");
  } else if (state === "play" && sack > 0 && deliveries === 0 && chimneys.some((c) => c.state === "wait" && c.x - camX < VW && c.x - camX > P.x)) {
    text("SCENDI SUI CAMINI", VW / 2, 34, 8, "#ffd34a", "center");
    text("PER CONSEGNARE", VW / 2, 45, 8, "#ffd34a", "center");
  }
}

// ---------- schermate ----------
function drawLogo(cx: number, y: number, big: number) {
  waveText("BEFANA", cx, y, big, ["#ffffff", "#f4ecd8"], 2);
  y += big + 8;
  waveText("TURBO", cx, y, big, ["#ffd34a", "#ff9a2a", "#ef4a2f", "#ff9a2a", "#ffd34a"], 2);
  return y + big;
}

function drawTitle() {
  g.fillStyle = "rgba(11,13,38,0.55)";
  g.fillRect(0, 0, VW, VH);
  const cx = VW / 2;
  const big = VW >= 300 ? 24 : 16;
  let y = Math.round(VH * (VH < 260 ? 0.05 : 0.08));
  if (VW >= 300) {
    text("VIDEOGIOCHI DELLA MIA INFANZIA", cx, y, 8, "#a9a3c8", "center");
    y += 14;
  } else {
    text("VIDEOGIOCHI DELLA", cx, y, 8, "#a9a3c8", "center");
    text("MIA INFANZIA", cx, y + 10, 8, "#a9a3c8", "center");
    y += 24;
  }
  const logoY = y;
  y = drawLogo(cx, y, big) + 8;
  // la Befana che svolazza accanto al logo, con la sua scia
  g.font = `${big}px ${FONT}`;
  const bx = Math.round(cx + g.measureText("TURBO").width / 2 + 30);
  const by = Math.round(logoY + big * 1.6 + Math.sin(clock * 3) * 4);
  for (let i = 0; i < 10; i++) {
    g.fillStyle = pick(FIRE);
    g.fillRect(bx - 22 - Math.round(rnd() * 26), by + 6 + Math.round(rnd() * 8), rint(2, 4), 2);
  }
  g.save();
  g.translate(bx, by);
  g.rotate(Math.sin(clock * 3) * -0.08);
  g.scale(2, 2);
  g.drawImage(SPR.normal[Math.floor(clock * 8) % 2 ? "fly1" : "fly2"], -12, -SPRITE_H / 2);
  g.restore();
  text(VW >= 300 ? "CONSEGNE ENTRO IL 6 GENNAIO" : "ENTRO IL 6 GENNAIO", cx, y, 8, "#62e08a", "center");
  y += 16;
  const lines = VW >= 300
    ? [isTouch ? "TIENI PREMUTO: LA SCOPA SALE" : "TIENI PREMUTO SPAZIO: SI SALE", "CARAMELLE NEL SACCO, IL SACCO PESA", "SCENDI SUI CAMINI CON LA CALZA"]
    : [isTouch ? "TIENI PREMUTO = SALI" : "SPAZIO = SALI", "IL SACCO PESA:", "SVUOTALO NEI CAMINI"];
  lines.forEach((l, i) => text(l, cx, y + i * 11, 8, "#f4ecd8", "center"));
  y += lines.length * 11 + 4;
  if (best > 0) {
    text(`RECORD ${best}`, cx, y, 8, "#ffd34a", "center");
    y += 12;
  }
  placeForm(y + 2);
}

function drawOver() {
  g.fillStyle = "rgba(11,13,38,0.82)";
  g.fillRect(0, 0, VW, VH);
  const cx = VW / 2;
  let y = Math.round(Math.max(VH * 0.06, VH / 2 - 125));
  text(overLine, cx, y, 8, "#ff8a8a", "center");
  y += 14;
  waveText("FINE CORSA", cx, y, VW >= 300 ? 16 : 16, ["#ffffff", "#ffd34a"], 2);
  y += 26;
  const sc = score();
  const rows: [string, string][] = [
    ["PUNTI", String(sc)],
    ["METRI", String(Math.floor(dist))],
    ["CONSEGNE", String(deliveries)],
    ["CARAMELLE", String(candiesTotal)],
    ["RECORD", String(best)],
  ];
  for (const [k, v] of rows) {
    text(k, cx - 6, y, 8, "#a9a3c8", "right");
    text(v, cx + 6, y, 8, "#ffffff", "left");
    y += 11;
  }
  if (sc >= best && sc > 0) waveText("NUOVO RECORD!", cx, y + 2, 8, ["#ffd34a", "#62e08a", "#5ec8ff", "#ff8ad8"], 2);
  y += 14;
  if (overDelay <= 0 && Math.floor(clock * 2) % 2 === 0) text(isTouch ? "TOCCA PER RIPARTIRE" : "SPAZIO PER RIPARTIRE", cx, y, 8, "#ffffff", "center");
  y += 11;
  if (!isTouch) text("ESC: CAMBIA NOME", cx, y, 8, "#a9a3c8", "center");
  y += 15;
  drawBoard(cx, y);
}

function drawBoard(cx: number, y: number) {
  text("CLASSIFICA", cx, y, 8, "#ffd34a", "center");
  y += 12;
  if (lbState === "loading") return text("...", cx, y, 8, "#a9a3c8", "center");
  if (lbState === "off" || !lb) return text("OFFLINE", cx, y, 8, "#a9a3c8", "center");
  if (!lb.rows.length) return text("SEI LA PRIMA!", cx, y, 8, "#62e08a", "center");
  const w = Math.min(VW - 40, 200);
  const row = (rank: number, who: string, pts: number, me: boolean) => {
    const c = me ? "#62e08a" : "#f4ecd8";
    text(`${rank}.`, cx - w / 2, y, 8, c, "left");
    text(who, cx - w / 2 + 34, y, 8, c, "left");
    text(String(pts), cx + w / 2, y, 8, c, "right");
    y += 10;
  };
  for (const r of lb.rows) row(r.rank, r.me ? "TU" : `#${r.tag}`, r.score, !!r.me);
  if (lb.me?.rank && lb.me.rank > lb.rows.length) row(lb.me.rank, "TU", lb.me.score, true);
  text(`${lb.total} GIOCATORI`, cx, y + 2, 8, "#a9a3c8", "center");
}

// in verticale il tetto della fascia di volo è un filo di luci che si vede
function drawCeiling() {
  if (CEIL < 44) return;
  const y0 = CEIL - 8;
  const off = -((camX * 0.6) % 48);
  for (let x = off - 48; x < VW + 48; x += 48) {
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      const lx = Math.round(x + t * 48);
      const ly = Math.round(y0 + Math.sin(t * Math.PI) * 5);
      g.fillStyle = "#5a5680";
      g.fillRect(lx, ly, 1, 1);
      if (k % 4 === 2) {
        g.fillStyle = (Math.floor(clock * 3) + k / 4) % 3 ? CANDY[(k / 4 + Math.round(x / 48)) % 5] : "#4a4060";
        g.fillRect(lx - 1, ly + 1, 2, 2);
      }
    }
  }
}

function drawWorld() {
  drawSky();
  drawCeiling();
  drawLayer("far", 0.12, FAR_W, 0);
  drawVolcanoSmoke();
  drawLayer("mid", 0.35, MID_W, 0);
  drawFog();
  drawHouses();
  drawChimneys();
  drawCandies();
  drawBoxes();
  drawDrones();
  drawLights();
  drawPlayer();
  drawRockets();
  drawFx();
  drawSnow();
  // linee di velocità quando la moka spinge
  if (speedMul > 1.25) {
    g.fillStyle = `rgba(255,255,255,${(speedMul - 1.25) * 0.5})`;
    for (let i = 0; i < 10; i++) {
      const y = Math.floor(hash(i + Math.floor(clock * 20) * 13) * (ROOF - CEIL)) + CEIL;
      const x = hash(i * 3 + Math.floor(clock * 20)) * VW;
      g.fillRect(Math.round(x), y, 20 + Math.round(hash(i) * 30), 1);
    }
  }
}

function drawCover() {
  drawWorld();
  const grad = g.createLinearGradient(0, 0, 0, VH * 0.6);
  grad.addColorStop(0, "rgba(11,13,38,0.75)");
  grad.addColorStop(1, "rgba(11,13,38,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, VW, VH * 0.6);
  drawLogo(VW / 2, 14, 32);
  // la Befana in grande, sacco pieno, scia di fuoco e stelline
  const bx = Math.round(VW * 0.6);
  const by = Math.round(VH * 0.66);
  let seed = 3;
  const r = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 90; i++) {
    const t = r();
    const x = bx - 36 - t * 150;
    const y = by + 12 + t * 40 + (r() - 0.5) * (8 + t * 30);
    g.fillStyle = t < 0.3 ? FIRE[Math.floor(r() * 2)] : t < 0.6 ? FIRE[2 + Math.floor(r() * 2)] : CANDY[Math.floor(r() * 5)];
    const s = t < 0.5 ? 3 : 2;
    if (t > 0.6 && r() < 0.5) {
      g.fillRect(Math.round(x) - 2, Math.round(y), 5, 1);
      g.fillRect(Math.round(x), Math.round(y) - 2, 1, 5);
    } else g.fillRect(Math.round(x), Math.round(y), s, s);
  }
  g.save();
  g.translate(bx, by);
  g.rotate(-0.12);
  g.scale(3, 3);
  g.drawImage(SPR.normal.fly2, -12, -SPRITE_H / 2);
  sack = 16;
  drawSack(0, 0);
  g.restore();
}

function draw() {
  g.save();
  if (shake > 0) {
    const m = Math.min(5, shake * 12);
    g.translate(Math.round(rand(-m, m)), Math.round(rand(-m, m)));
  }
  if (COVER) drawCover();
  else drawWorld();
  g.restore();
  if (!COVER) {
    if (state === "title") drawTitle();
    else {
      drawHud();
      if (paused) {
        g.fillStyle = "rgba(11,13,38,0.7)";
        g.fillRect(0, 0, VW, VH);
        waveText("PAUSA", VW / 2, VH / 2 - 16, 16, ["#ffffff"], 2);
        text(isTouch ? "TOCCA PER RIPRENDERE" : "P PER RIPRENDERE", VW / 2, VH / 2 + 8, 8, "#a9a3c8", "center");
      }
      if (state === "over") drawOver();
    }
  }
  if (flash > 0) {
    g.globalAlpha = Math.min(0.5, flash * 1.5);
    g.fillStyle = flashColor;
    g.fillRect(0, 0, VW, VH);
    g.globalAlpha = 1;
  }
  g.drawImage(overlay, 0, 0);
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.imageSmoothingEnabled = false;
  out.drawImage(buf, 0, 0, canvas.width, canvas.height);
}

// ---------- loop ----------
let last = performance.now();
let acc = 0;
const STEP = 1 / 120;
function frame(t: number) {
  acc += Math.min(0.1, (t - last) / 1000);
  last = t;
  while (acc >= STEP) {
    update(STEP);
    acc -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}

layout();
fitCanvas();
reset();
if (COVER) {
  // copertina: un po' di volo simulato, poi la scena si ferma su un bel momento
  autopilot = true;
  sack = 14;
  for (let i = 0; i < 300; i++) update(STEP);
  P.y = ROOF - 70;
  P.vy = -60;
  candies = [];
  lights = [];
  rockets = [];
  candyLine(camX + VW * 0.75, VH * 0.6, 6, -3);
  addLight(camX + VW * 0.18, VH * 0.5, 50, -Math.PI / 4);
  const loop = () => {
    clock += 1 / 60;
    updateFx(1 / 60);
    draw();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
} else {
  showForm(true);
  requestAnimationFrame(frame);
}
if (location.hostname === "localhost")
  Object.assign(window, {
    __bt: {
      die: () => die("zap"),
      go: (m: number) => {
        camX = m * 10;
        houses = [];
        nextHouse = camX - 20;
        nextChimney = camX + VW;
        nextX = camX + VW + 40;
        chimneys = [];
        lights = [];
        candies = [];
      },
      box: () => giveBox(),
      mount: (m: Mount) => {
        P.mount = m;
        P.mountT = m === "moka" ? 4.2 : 16;
      },
      sack: (n: number) => (sack = n),
      god: (on = true) => (godMode = on),
      get w() {
        return { lights, rockets, drones, camX, px: P.x, speed: speed * speedMul, CEIL, ROOF, chimneys, vy: P.vy };
      },
      get s() {
        return { state, dist, sack, streak, score: score(), y: P.y, mount: P.mount, kill: lastKill };
      },
    },
  });

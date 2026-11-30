// Grafica dipinta (v09; tema totem da v11): sprite e sfondi generati con Codex image_gen, scontornati con tools/cutout.py,
// serviti da dist/art. Il gioco disegna su un buffer a piena risoluzione (scala S) con lo smussamento acceso:
// le coordinate restano quelle logiche (~480x270), le immagini si disegnano a una misura logica.

const load = (n: string, ext = "png") => {
  const i = new Image();
  i.decoding = "async";
  i.src = `art/${n}.${ext}`;
  return i;
};
export type Img = HTMLImageElement;

export const A = {
  run: [0, 1, 2, 3].map((k) => load(`cat-run-${k}`)),
  up: load("cat-up"),
  fly: load("cat-fly"),
  fall: load("cat-fall"),
  dead: load("cat-dead"),
  flame: [load("flame-0"), load("flame-1"), load("flame-2")],
  box: load("box"),
  fish: load("fish"),
  magnet: load("magnet"),
  coin: [load("coin-0")],
  shield: load("shield"),
  gem: load("gem"),
  pod: load("pod"),
  collar: load("collar"),
  yarn: load("yarn"),
  node: load("node"),
  coil: load("coil"),
  cannon: load("cannon"),
  vacuum: load("vacuum"),
  rocks: [load("hairball-s"), load("cucumber"), load("hairball")],
  bg: [0, 1, 2, 3, 4].map((k) => load(`bg-${k}`, "jpg")),
  floor: load("floor"),
  ceil: load("ceiling"),
};

export const ready = (i: Img) => i.complete && i.naturalWidth > 0;

// ---------- cache delle immagini già ridotte alla misura del canvas ----------
// Ridurre al volo un'immagine grande a ogni frame costa molta GPU: ogni (immagine, altezza in pixel del canvas)
// si riduce una volta sola in un canvas e da lì si disegna 1:1.
let RES = 2;
const cache = new Map<string, HTMLCanvasElement>();
export function setRes(r: number) {
  if (Math.abs(r - RES) > 1e-3) cache.clear();
  RES = r;
}
function scaled(i: Img, h: number, tint?: string): CanvasImageSource {
  const ph = Math.max(1, Math.round(h * RES));
  const key = `${i.src}|${ph}|${tint ?? ""}`;
  let c = cache.get(key);
  if (!c) {
    if (cache.size > 400) cache.clear();
    c = document.createElement("canvas");
    c.height = ph;
    c.width = Math.max(1, Math.round((i.naturalWidth / i.naturalHeight) * ph));
    const x = c.getContext("2d")!;
    x.imageSmoothingQuality = "high";
    // riduzione a passi di metà: più nitida e senza scalettature
    let src: CanvasImageSource = i;
    let sw = i.naturalWidth;
    let sh = i.naturalHeight;
    while (sh / 2 > ph * 1.01) {
      const t = document.createElement("canvas");
      t.width = Math.ceil(sw / 2);
      t.height = Math.ceil(sh / 2);
      const tx = t.getContext("2d")!;
      tx.imageSmoothingQuality = "high";
      tx.drawImage(src, 0, 0, t.width, t.height);
      src = t;
      sw = t.width;
      sh = t.height;
    }
    x.drawImage(src, 0, 0, c.width, c.height);
    if (tint) {
      x.globalCompositeOperation = "source-atop";
      x.fillStyle = tint;
      x.fillRect(0, 0, c.width, c.height);
    }
    cache.set(key, c);
  }
  return c;
}
/** Larghezza logica di un'immagine disegnata alta h. */
export const wOf = (i: Img, h: number) => (ready(i) ? (i.naturalWidth / i.naturalHeight) * h : h);

/**
 * Disegna un'immagine alta h con il punto (ax, ay) (frazioni della sua misura, 0.5/0.5 = centro) in (x, y).
 * flip specchia in orizzontale, rot ruota attorno al punto d'ancoraggio, sx allarga/stringe in orizzontale.
 */
export function put(g: CanvasRenderingContext2D, i: Img, x: number, y: number, h: number, o: { ax?: number; ay?: number; flip?: boolean; flipY?: boolean; rot?: number; sx?: number; alpha?: number } = {}) {
  if (!ready(i)) return;
  const w = wOf(i, h) * (o.sx ?? 1);
  const ax = o.ax ?? 0.5;
  const ay = o.ay ?? 0.5;
  const c = scaled(i, h);
  if (!o.flip && !o.flipY && !o.rot && o.alpha === undefined) {
    g.drawImage(c, x - w * ax, y - h * ay, w, h);
    return;
  }
  g.save();
  if (o.alpha !== undefined) g.globalAlpha *= o.alpha;
  g.translate(x, y);
  if (o.rot) g.rotate(o.rot);
  g.scale(o.flip ? -1 : 1, o.flipY ? -1 : 1);
  g.drawImage(c, -w * ax, -h * ay, w, h);
  g.restore();
}

/** Metà sinistra o destra di un'immagine (per l'anello: dietro e davanti al gatto). */
export function putHalf(g: CanvasRenderingContext2D, i: Img, x: number, y: number, w: number, h: number, right: boolean) {
  if (!ready(i)) return;
  const c = scaled(i, h) as HTMLCanvasElement;
  const nw = c.width / 2;
  g.drawImage(c, right ? nw : 0, 0, nw, c.height, right ? x : x - w / 2, y - h / 2, w / 2, h);
}

/** Una fascia che si ripete in orizzontale (pavimento, soffitto, sfondo), alta h, con l'alto in y. */
export function strip(g: CanvasRenderingContext2D, i: Img, off: number, y: number, h: number, x0: number, x1: number, mirror = false, tint?: string) {
  if (!ready(i)) return;
  const c = scaled(i, h, tint);
  const w = wOf(i, h);
  const m = ((off % (w * (mirror ? 2 : 1))) + w * (mirror ? 2 : 1)) % (w * (mirror ? 2 : 1));
  let k = 0;
  for (let x = x0 - m; x < x1; x += w, k++) {
    if (x + w <= x0) continue;
    if (mirror && k % 2 === 1) {
      g.save();
      g.translate(x + w, y);
      g.scale(-1, 1);
      g.drawImage(c, 0, 0, w + 0.5, h);
      g.restore();
    } else g.drawImage(c, x, y, w + 0.5, h);
  }
}

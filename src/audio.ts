// Musica ed effetti generati con Web Audio: nessun file audio esterno.
// Traccia originale: synth-chiptune in La minore, basso a ottave, arpeggi con eco, melodia a onda quadra.
// Ogni settore la trasporta un po'; l'UFO aggiunge un theremin che raddoppia la melodia.

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let noiseBuf: AudioBuffer;
let muted = false;
const VOL = 0.5;
const MUSIC_VOL = 0.28;
const MUTE_KEY = "totem-turbo-muted";

try {
  muted = localStorage.getItem(MUTE_KEY) === "1";
} catch {
  /* niente storage */
}

export function initAudio() {
  if (ctx) {
    if (ctx.state === "suspended") void ctx.resume();
    return;
  }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOL;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 4;
  master.connect(comp).connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.0001;
  musicBus.connect(master);
  sfxBus = ctx.createGain();
  sfxBus.gain.value = 0.6;
  sfxBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  setupThrust();
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    /* pazienza */
  }
  if (ctx) master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.02);
  return muted;
}
export const isMuted = () => muted;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
const now = () => (ctx ? ctx.currentTime : 0);

function tone(bus: GainNode, type: OscillatorType, f0: number, f1: number, t: number, dur: number, vol: number) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(bus: GainNode, t: number, dur: number, vol: number, freq = 6000, type: BiquadFilterType = "highpass", q = 0.7, f1 = 0) {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(bus);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

// ---------- spinta del jetpack: rumore filtrato continuo con un ronzio sotto ----------
let thrustGain: GainNode | null = null;
let thrustFilter: BiquadFilterNode;
function setupThrust() {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  thrustFilter = ctx.createBiquadFilter();
  thrustFilter.type = "bandpass";
  thrustFilter.frequency.value = 500;
  thrustFilter.Q.value = 0.8;
  thrustGain = ctx.createGain();
  thrustGain.gain.value = 0;
  s.connect(thrustFilter).connect(thrustGain).connect(sfxBus);
  s.start();
}
export function thrust(on: boolean, power = 1) {
  if (!ctx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(on ? 0.2 * power : 0, ctx.currentTime, on ? 0.03 : 0.07);
  thrustFilter.frequency.setTargetAtTime(on ? 700 * power : 300, ctx.currentTime, 0.08);
}

// ---------- raggio laser in carica: un suono che dura finché il raggio è acceso ----------
let beamHum: { o: OscillatorNode; g: GainNode } | null = null;
export function beam(on: boolean) {
  if (!ctx) return;
  if (on && !beamHum) {
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.value = 55;
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.setTargetAtTime(0.09, ctx.currentTime, 0.02);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 30;
    const lg = ctx.createGain();
    lg.gain.value = 8;
    lfo.connect(lg).connect(o.frequency);
    lfo.start();
    o.connect(f).connect(g).connect(sfxBus);
    o.start();
    beamHum = { o, g };
    o.onended = () => lfo.stop();
  } else if (!on && beamHum) {
    const b = beamHum;
    beamHum = null;
    b.g.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    b.o.stop(ctx.currentTime + 0.3);
  }
}

// ---------- effetti ----------
let gemStep = 0;
let gemTime = 0;
const PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27, 29, 31];
export const sfx = {
  gem(big = false) {
    const t = now();
    gemStep = t - gemTime < 0.3 ? Math.min(gemStep + 1, PENTA.length - 1) : 0;
    gemTime = t;
    const n = 81 + PENTA[gemStep] + (big ? 12 : 0);
    tone(sfxBus, "square", hz(n), hz(n), t, 0.05, 0.05);
    tone(sfxBus, "triangle", hz(n + 7), hz(n + 7), t + 0.03, 0.09, 0.07);
  },
  ring(mult: number) {
    const t = now();
    noise(sfxBus, t, 0.35, 0.18, 800, "bandpass", 1.5, 4000);
    const ch = [0, 4, 7, 12, 16, 19, 24].slice(0, 2 + Math.min(mult, 5));
    ch.forEach((s, i) => tone(sfxBus, "square", hz(69 + s), hz(69 + s), t + i * 0.04, 0.16, 0.07));
  },
  ringMiss() {
    const t = now();
    tone(sfxBus, "triangle", hz(64), hz(57), t, 0.25, 0.14);
    tone(sfxBus, "triangle", hz(60), hz(53), t + 0.08, 0.25, 0.1);
  },
  nearMiss() {
    const t = now();
    noise(sfxBus, t, 0.12, 0.15, 2000, "bandpass", 2, 6000);
    tone(sfxBus, "sine", 1200, 2400, t, 0.08, 0.06);
  },
  warn() {
    tone(sfxBus, "square", 1050, 1050, now(), 0.05, 0.05);
  },
  lock() {
    const t = now();
    tone(sfxBus, "square", 1580, 1580, t, 0.04, 0.06);
    tone(sfxBus, "square", 1580, 1580, t + 0.07, 0.04, 0.06);
  },
  launch() {
    const t = now();
    noise(sfxBus, t, 0.5, 0.3, 600, "bandpass", 1.2, 3000);
    tone(sfxBus, "sawtooth", 200, 900, t, 0.3, 0.05);
  },
  charge() {
    const t = now();
    tone(sfxBus, "sawtooth", 120, 1100, t, 0.38, 0.06);
    tone(sfxBus, "square", 240, 2200, t, 0.38, 0.03);
  },
  fire() {
    const t = now();
    noise(sfxBus, t, 0.25, 0.3, 3000, "bandpass", 0.8);
    tone(sfxBus, "square", 880, 220, t, 0.2, 0.08);
  },
  boom() {
    const t = now();
    noise(sfxBus, t, 0.6, 0.55, 1400, "lowpass", 0.7, 120);
    tone(sfxBus, "sine", 160, 35, t, 0.4, 0.45);
    tone(sfxBus, "square", 90, 40, t, 0.2, 0.12);
  },
  zap() {
    const t = now();
    for (let i = 0; i < 6; i++) tone(sfxBus, "sawtooth", 150 + Math.random() * 400, 70, t + i * 0.035, 0.05, 0.11);
    noise(sfxBus, t, 0.3, 0.3, 4000);
  },
  thud() {
    const t = now();
    noise(sfxBus, t, 0.1, 0.22, 500, "lowpass");
    tone(sfxBus, "sine", 130, 50, t, 0.1, 0.22);
  },
  step(k: number) {
    tone(sfxBus, "square", k ? 190 : 160, 90, now(), 0.025, 0.025);
  },
  pod() {
    const t = now();
    [0, 7, 12, 16, 19, 24, 28].forEach((s, i) => tone(sfxBus, "square", hz(72 + s), hz(72 + s), t + i * 0.035, 0.12, 0.08));
    noise(sfxBus, t, 0.4, 0.12, 2000, "highpass", 0.7, 8000);
  },
  shield() {
    const t = now();
    tone(sfxBus, "sine", 300, 1400, t, 0.3, 0.12);
    tone(sfxBus, "triangle", 450, 2100, t + 0.05, 0.3, 0.06);
  },
  pop() {
    const t = now();
    noise(sfxBus, t, 0.3, 0.45, 2500, "lowpass", 0.7, 300);
    tone(sfxBus, "square", 900, 90, t, 0.25, 0.12);
  },
  ufo() {
    const t = now();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const l = ctx.createOscillator();
    const lg = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(400, t);
    o.frequency.exponentialRampToValueAtTime(1200, t + 0.6);
    l.frequency.value = 9;
    lg.gain.value = 40;
    l.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(sfxBus);
    o.start(t);
    l.start(t);
    o.stop(t + 0.75);
    l.stop(t + 0.75);
  },
  hop() {
    const t = now();
    tone(sfxBus, "sine", 300, 700, t, 0.12, 0.1);
    noise(sfxBus, t, 0.12, 0.1, 900, "bandpass", 1.5);
  },
  warp() {
    const t = now();
    noise(sfxBus, t, 1.1, 0.35, 300, "bandpass", 1, 6000);
    tone(sfxBus, "sawtooth", 80, 800, t, 0.9, 0.06);
  },
  smash() {
    const t = now();
    noise(sfxBus, t, 0.2, 0.35, 1800, "lowpass", 0.8, 300);
    tone(sfxBus, "square", 500, 120, t, 0.12, 0.08);
  },
  // tonfo di legno (il totem che sbatte): due colpi secchi, corpo grave e un "tok" di legno
  bonk() {
    const t = now();
    tone(sfxBus, "sine", 420, 140, t, 0.18, 0.3);
    tone(sfxBus, "triangle", 900, 620, t, 0.06, 0.18);
    noise(sfxBus, t, 0.08, 0.25, 1400, "bandpass", 3);
    tone(sfxBus, "sine", 360, 120, t + 0.16, 0.16, 0.2);
    noise(sfxBus, t + 0.16, 0.06, 0.18, 1200, "bandpass", 3);
  },
  mission() {
    const t = now();
    [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => tone(sfxBus, "square", hz(76 + s), hz(76 + s), t + i * 0.07, 0.12, 0.08));
  },
  // miagolio sintetico: dente di sega con due formanti che scorrono (mi-a-o)
  meow() {
    if (!ctx) return;
    const t = now();
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(520, t);
    o.frequency.linearRampToValueAtTime(760, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(380, t + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.04);
    g.gain.setValueAtTime(0.2, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    for (const [f0, f1, f2, v] of [[700, 1700, 900, 1], [2200, 2800, 2000, 0.6]] as const) {
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.Q.value = 6;
      f.frequency.setValueAtTime(f0, t);
      f.frequency.linearRampToValueAtTime(f1, t + 0.15);
      f.frequency.linearRampToValueAtTime(f2, t + 0.5);
      const fg = ctx.createGain();
      fg.gain.value = v;
      o.connect(f).connect(fg).connect(g);
    }
    g.connect(sfxBus);
    o.start(t);
    o.stop(t + 0.6);
  },
  over() {
    const t = now();
    [7, 3, 0, -2, -5, -9].forEach((s, i) => tone(sfxBus, "square", hz(69 + s), hz(69 + s), t + 0.3 + i * 0.13, 0.17, 0.09));
  },
  select() {
    const t = now();
    tone(sfxBus, "square", hz(81), hz(81), t, 0.06, 0.09);
    tone(sfxBus, "square", hz(88), hz(88), t + 0.06, 0.1, 0.09);
  },
  zone() {
    const t = now();
    [0, 7, 12, 19, 24].forEach((s, i) => tone(sfxBus, "triangle", hz(69 + s), hz(69 + s), t + i * 0.08, 0.35, 0.1));
    noise(sfxBus, t, 0.8, 0.1, 400, "bandpass", 1, 5000);
  },
};

// ---------- musica ----------
// La minore, 126 bpm che salgono con la velocità. 8 battute = 128 sedicesimi: Am F C G | Am F Dm E
const CHORDS = [
  [57, 60, 64],
  [57, 60, 65],
  [55, 60, 64],
  [55, 59, 62],
  [57, 60, 64],
  [57, 60, 65],
  [57, 62, 65],
  [56, 59, 64],
];
const ROOTS = [45, 41, 48, 43, 45, 41, 38, 40];
// -1 = la nota precedente continua, 0 = pausa
const LEAD = [
  76, -1, -1, 74, 76, -1, 79, -1, 81, -1, 79, -1, 76, -1, 74, -1,
  72, -1, -1, -1, 74, -1, 72, -1, 69, -1, -1, -1, 0, 0, 72, 74,
  76, -1, -1, 74, 76, -1, 79, -1, 84, -1, 83, -1, 79, -1, 76, -1,
  74, -1, -1, -1, 71, -1, 74, -1, 79, -1, -1, -1, 0, 0, 0, 0,
  81, -1, 79, -1, 76, -1, 79, -1, 81, -1, 84, -1, 83, -1, 81, -1,
  79, -1, 77, -1, 76, -1, 74, -1, 72, -1, 74, -1, 76, -1, -1, -1,
  77, -1, 76, -1, 74, -1, 72, -1, 74, -1, 77, -1, 81, -1, -1, -1,
  80, -1, -1, -1, 76, -1, -1, -1, 71, -1, 74, -1, 76, -1, -1, -1,
];
const KEYS = [0, 2, -2, 3, -4]; // trasposizione per settore

let musicOn = false;
let step = 0;
let nextTime = 0;
let tempo = 126;
let timer: number | undefined;
let ufoOn = false;
let key = 0;
let echo: DelayNode | null = null;
let echoIn: GainNode;

function setupEcho() {
  if (!ctx || echo) return;
  echo = ctx.createDelay(1);
  const fb = ctx.createGain();
  fb.gain.value = 0.35;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2200;
  echoIn = ctx.createGain();
  echoIn.connect(echo);
  echo.connect(lp).connect(fb).connect(echo);
  lp.connect(musicBus);
}

function voice(type: OscillatorType, freq: number, t: number, dur: number, vol: number, cutoff = 20000, send = 0, vib = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.setValueAtTime(vol * 0.75, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
  o.connect(f).connect(g).connect(musicBus);
  if (vib) {
    const l = ctx.createOscillator();
    const lg = ctx.createGain();
    l.frequency.value = 6;
    lg.gain.value = freq * vib;
    l.connect(lg).connect(o.frequency);
    l.start(t);
    l.stop(t + dur + 0.08);
  }
  if (send && echoIn) {
    const s = ctx.createGain();
    s.gain.value = send;
    g.connect(s).connect(echoIn);
  }
  o.start(t);
  o.stop(t + dur + 0.08);
}

export function setTempo(speedK: number) {
  tempo = Math.min(126 + speedK * 24, 150);
}
export function setUfo(on: boolean) {
  ufoOn = on;
}
export function setKey(biome: number) {
  key = KEYS[biome % KEYS.length];
}

export function startMusic() {
  if (!ctx) return;
  musicOn = true;
  step = 0;
  key = 0;
  nextTime = ctx.currentTime + 0.05;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(MUSIC_VOL, ctx.currentTime, 0.05);
  if (timer === undefined) timer = window.setInterval(schedule, 25);
}
export function stopMusic() {
  musicOn = false;
  ufoOn = false;
  beam(false);
  if (ctx) musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
}
export function pauseMusic(p: boolean) {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(p ? 0.0001 : MUSIC_VOL, ctx.currentTime, 0.05);
  thrust(false);
  if (p) beam(false);
}

function schedule() {
  if (!ctx || !musicOn) return;
  const sixteenth = 60 / tempo / 4;
  while (nextTime < ctx.currentTime + 0.12) {
    playStep(step, nextTime, sixteenth);
    step = (step + 1) % 512;
    nextTime += sixteenth;
  }
}

function playStep(s: number, t: number, len: number) {
  if (!ctx) return;
  setupEcho();
  if (echo) echo.delayTime.setValueAtTime(len * 3, t);
  const loop = Math.floor(s / 128); // 0: intro, poi tutto
  const i = s % 128;
  const bar = Math.floor(i / 16);
  const inBar = i % 16;
  const chord = CHORDS[bar].map((n) => n + key);
  const root = ROOTS[bar] + key;

  // batteria: cassa in quattro dalla seconda volta, rullante sul 2 e 4, charleston in sedicesimi
  if (inBar % 4 === 0 && (loop > 0 || inBar % 8 === 0)) tone(musicBus, "sine", 160, 42, t, 0.16, 0.75);
  if (inBar % 8 === 4) {
    noise(musicBus, t, 0.14, 0.24, 1800, "bandpass", 0.6);
    tone(musicBus, "triangle", 260, 170, t, 0.06, 0.12);
  }
  if (loop > 0 || inBar % 2 === 0) noise(musicBus, t, 0.03, inBar % 4 === 2 ? 0.09 : 0.04, 9000, "highpass");

  // basso a ottave in crome
  if (inBar % 2 === 0) voice(inBar % 4 === 0 ? "triangle" : "square", hz(root + (inBar % 4 === 2 ? 12 : 0)), t, len * 1.7, inBar % 4 === 2 ? 0.06 : 0.3, 900);
  // arpeggio in sedicesimi con eco
  const arp = chord[[0, 1, 2, 1][inBar % 4]] + 12 + (inBar >= 8 ? 12 : 0) * (bar % 2);
  voice("square", hz(arp), t, len * 0.6, 0.022, 2600, 0.45);
  // pad lungo a inizio battuta
  if (inBar === 0) for (const n of chord) voice("sawtooth", hz(n), t, len * 15, 0.012, 1200, 0.2);
  // melodia
  const m = LEAD[i];
  if (m > 0 && loop > 0) {
    let dur = 1;
    while (i + dur < 128 && LEAD[i + dur] === -1) dur++;
    voice("square", hz(m + key), t, len * dur * 0.9, 0.055, 3200, 0.3);
    if (ufoOn) voice("sine", hz(m + key + 12), t, len * dur * 0.95, 0.07, 20000, 0.4, 0.015);
  }
}

// Musica ed effetti generati con Web Audio: nessun file audio esterno.
// La traccia è originale: chiptune festosa in Re maggiore con sonagli, e una zampogna che entra col power-up.

let ctx: AudioContext | null = null;
let master: GainNode;
let musicBus: GainNode;
let sfxBus: GainNode;
let noiseBuf: AudioBuffer;
let muted = false;
const VOL = 0.5;
const MUTE_KEY = "befana-turbo-muted";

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
  master.connect(ctx.destination);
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

function noise(bus: GainNode, t: number, dur: number, vol: number, freq = 6000, type: BiquadFilterType = "highpass", q = 0.7) {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(sfxBus === bus ? sfxBus : bus);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

// ---------- spinta della scopa: rumore filtrato continuo ----------
let thrustGain: GainNode | null = null;
let thrustFilter: BiquadFilterNode;
function setupThrust() {
  if (!ctx) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.loop = true;
  thrustFilter = ctx.createBiquadFilter();
  thrustFilter.type = "bandpass";
  thrustFilter.frequency.value = 700;
  thrustFilter.Q.value = 0.9;
  thrustGain = ctx.createGain();
  thrustGain.gain.value = 0;
  s.connect(thrustFilter).connect(thrustGain).connect(sfxBus);
  s.start();
}
export function thrust(on: boolean, power = 1) {
  if (!ctx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(on ? 0.22 * power : 0, ctx.currentTime, on ? 0.03 : 0.08);
  thrustFilter.frequency.setTargetAtTime(on ? 900 * power : 400, ctx.currentTime, 0.1);
}

// ---------- effetti ----------
let candyStep = 0;
let candyTime = 0;
export const sfx = {
  candy() {
    const t = now();
    candyStep = t - candyTime < 0.35 ? Math.min(candyStep + 1, 14) : 0;
    candyTime = t;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28, 31, 33];
    const n = 79 + scale[candyStep];
    tone(sfxBus, "square", hz(n), hz(n), t, 0.06, 0.07);
    tone(sfxBus, "sine", hz(n + 12), hz(n + 12), t + 0.02, 0.08, 0.06);
  },
  deliver(mult: number) {
    const t = now();
    const notes = [0, 4, 7, 12, 16, 19, 24].slice(0, 3 + Math.min(mult, 4));
    notes.forEach((s, i) => {
      tone(sfxBus, "square", hz(74 + s), hz(74 + s), t + i * 0.055, 0.14, 0.1);
      tone(sfxBus, "sine", hz(86 + s), hz(86 + s) * 0.995, t + i * 0.055, 0.5, 0.06);
    });
    sleigh(t, 8, 0.06);
  },
  miss() {
    const t = now();
    tone(sfxBus, "triangle", hz(67), hz(60), t, 0.25, 0.15);
  },
  nearMiss() {
    const t = now();
    tone(sfxBus, "sine", 1400, 2200, t, 0.08, 0.08);
  },
  warn() {
    const t = now();
    tone(sfxBus, "square", 1320, 1320, t, 0.05, 0.06);
  },
  lock() {
    const t = now();
    tone(sfxBus, "square", 1760, 1760, t, 0.04, 0.07);
    tone(sfxBus, "square", 1760, 1760, t + 0.07, 0.04, 0.07);
  },
  rocket() {
    const t = now();
    noise(sfxBus, t, 0.6, 0.35, 1800, "bandpass", 1.5);
    tone(sfxBus, "sawtooth", 900, 300, t, 0.5, 0.05);
  },
  boom() {
    const t = now();
    noise(sfxBus, t, 0.5, 0.5, 900, "lowpass");
    tone(sfxBus, "sine", 140, 40, t, 0.35, 0.4);
    for (let i = 0; i < 6; i++) tone(sfxBus, "square", 2000 + Math.random() * 2000, 1500, t + 0.1 + i * 0.05, 0.04, 0.03);
  },
  zap() {
    const t = now();
    for (let i = 0; i < 5; i++) tone(sfxBus, "sawtooth", 120 + Math.random() * 200, 60, t + i * 0.04, 0.05, 0.12);
    noise(sfxBus, t, 0.3, 0.3, 3000);
  },
  thud() {
    const t = now();
    noise(sfxBus, t, 0.12, 0.25, 500, "lowpass");
    tone(sfxBus, "sine", 120, 50, t, 0.12, 0.25);
  },
  box() {
    const t = now();
    [0, 7, 12, 16, 19, 24].forEach((s, i) => tone(sfxBus, "triangle", hz(72 + s), hz(72 + s), t + i * 0.04, 0.14, 0.14));
    sleigh(t, 10, 0.08);
  },
  moka() {
    const t = now();
    noise(sfxBus, t, 0.9, 0.3, 2500, "highpass");
    for (let i = 0; i < 8; i++) tone(sfxBus, "sine", 200 + Math.random() * 300, 120, t + i * 0.06, 0.05, 0.12);
  },
  puff() {
    const t = now();
    noise(sfxBus, t, 0.18, 0.25, 600, "bandpass", 1.2);
    tone(sfxBus, "sine", 180, 260, t, 0.12, 0.08);
  },
  pop() {
    const t = now();
    noise(sfxBus, t, 0.25, 0.5, 1500, "lowpass");
    tone(sfxBus, "square", 600, 80, t, 0.25, 0.15);
  },
  shieldHit() {
    const t = now();
    tone(sfxBus, "square", 500, 120, t, 0.3, 0.15);
    noise(sfxBus, t, 0.25, 0.4, 1200, "lowpass");
  },
  over() {
    const t = now();
    [7, 5, 4, 2, 0, -5].forEach((s, i) => tone(sfxBus, "square", hz(74 + s), hz(74 + s), t + i * 0.14, 0.18, 0.12));
  },
  select() {
    const t = now();
    tone(sfxBus, "square", hz(86), hz(86), t, 0.06, 0.1);
    tone(sfxBus, "square", hz(93), hz(93), t + 0.06, 0.1, 0.1);
    sleigh(t, 4, 0.05);
  },
  zone() {
    const t = now();
    [0, 4, 7, 12].forEach((s, i) => tone(sfxBus, "triangle", hz(79 + s), hz(79 + s), t + i * 0.09, 0.3, 0.12));
  },
};

function sleigh(t: number, n: number, vol: number) {
  for (let i = 0; i < n; i++) noise(sfxBus, t + i * 0.035, 0.05, vol * (1 - i / n), 7500, "bandpass", 4);
}

// ---------- musica ----------
// Re maggiore, 140 bpm. Giro A: D Bm G A, giro B: G A F#m Bm-A. 8 battute = 128 sedicesimi.
const CHORDS = [
  [62, 66, 69], // D
  [59, 62, 66], // Bm
  [55, 59, 62], // G
  [57, 61, 64], // A
  [55, 59, 62], // G
  [57, 61, 64], // A
  [54, 57, 61], // F#m
  [59, 62, 66], // Bm
];
const ROOTS = [38, 35, 43, 45, 43, 45, 42, 47];
// -1 = la nota precedente continua, 0 = pausa
const LEAD = [
  74, -1, 78, -1, 81, -1, 78, -1, 79, 78, 76, -1, 74, -1, 0, 0,
  71, -1, 74, -1, 78, -1, 74, -1, 76, 74, 73, -1, 71, -1, 0, 0,
  79, -1, 0, 81, 83, -1, 81, 79, 78, -1, 76, -1, 74, -1, 76, -1,
  76, -1, -1, -1, 73, -1, 76, -1, 81, -1, -1, -1, 0, 0, 0, 0,
  83, -1, 81, -1, 79, -1, 78, -1, 79, -1, 83, -1, 86, -1, -1, -1,
  85, -1, 83, -1, 81, -1, 79, -1, 78, -1, 76, -1, 73, -1, 0, 0,
  78, -1, 81, -1, 85, -1, 81, -1, 78, -1, 76, -1, 78, -1, 81, -1,
  83, -1, -1, -1, 81, -1, -1, -1, 74, -1, -1, -1, 0, 0, 0, 0,
];

let musicOn = false;
let step = 0;
let nextTime = 0;
let tempo = 140;
let timer: number | undefined;
let zampogna = 0; // 0..1: drone e "canna" sopra la melodia
let echo: DelayNode | null = null;
let echoIn: GainNode;

function setupEcho() {
  if (!ctx || echo) return;
  echo = ctx.createDelay(1);
  const fb = ctx.createGain();
  fb.gain.value = 0.3;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2500;
  echoIn = ctx.createGain();
  echoIn.gain.value = 1;
  echoIn.connect(echo);
  echo.connect(lp).connect(fb).connect(echo);
  lp.connect(musicBus);
}

function voice(type: OscillatorType, freq: number, t: number, dur: number, vol: number, cutoff = 20000, send = 0, filter: BiquadFilterType = "lowpass", q = 1) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = cutoff;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.006);
  g.gain.setValueAtTime(vol * 0.8, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
  o.connect(f).connect(g).connect(musicBus);
  if (send && echoIn) {
    const s = ctx.createGain();
    s.gain.value = send;
    g.connect(s).connect(echoIn);
  }
  o.start(t);
  o.stop(t + dur + 0.08);
}

export function setTempo(speedK: number) {
  tempo = Math.min(140 + speedK * 26, 168);
}
export function setZampogna(on: boolean) {
  zampogna = on ? 1 : 0;
}

export function startMusic() {
  if (!ctx) return;
  musicOn = true;
  step = 0;
  nextTime = ctx.currentTime + 0.05;
  musicBus.gain.cancelScheduledValues(ctx.currentTime);
  musicBus.gain.setTargetAtTime(0.3, ctx.currentTime, 0.05);
  if (timer === undefined) timer = window.setInterval(schedule, 25);
}
export function stopMusic() {
  musicOn = false;
  zampogna = 0;
  if (ctx) musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
}
export function pauseMusic(p: boolean) {
  if (!ctx) return;
  musicBus.gain.setTargetAtTime(p ? 0.0001 : 0.3, ctx.currentTime, 0.05);
  thrust(false);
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
  const loop = Math.floor(s / 128); // 0: intro leggera, poi tutto
  const i = s % 128;
  const bar = Math.floor(i / 16);
  const inBar = i % 16;
  const chord = CHORDS[bar];
  const root = ROOTS[bar];

  // cassa e rullante
  if (inBar % 8 === 0) tone(musicBus, "sine", 150, 45, t, 0.18, 0.8);
  if (inBar % 8 === 4) {
    noise(musicBus, t, 0.12, 0.25, 1500, "bandpass", 0.6);
    tone(musicBus, "triangle", 240, 160, t, 0.06, 0.15);
  }
  // sonagli della slitta in ottavi, accento in levare
  if (inBar % 2 === 0) noise(musicBus, t, 0.05, inBar % 4 === 2 ? 0.12 : 0.06, 8000, "bandpass", 3);

  // basso saltellante: tonica e quinta
  if (inBar % 4 === 0 || inBar % 4 === 3) {
    const n = inBar % 4 === 3 ? root + 7 : root;
    voice("triangle", hz(n), t, len * 1.6, 0.32);
  }
  // accordi stoppati sul levare (tipo carillon)
  if (inBar % 4 === 2) for (const n of chord) voice("square", hz(n + 12), t, len * 0.7, 0.025, 2400);
  // arpeggio carillon in crome dalla seconda volta
  if (loop > 0 && inBar % 2 === 1) {
    const n = chord[(inBar >> 1) % 3] + 24;
    voice("sine", hz(n), t, len * 1.5, 0.04, 20000, 0.5);
  }
  // melodia
  const m = LEAD[i];
  if (m > 0 && loop > 0) {
    let dur = 1;
    while (i + dur < 128 && LEAD[i + dur] === -1) dur++;
    voice("square", hz(m), t, len * dur * 0.9, 0.06, 3500, 0.25);
    if (zampogna) voice("sawtooth", hz(m), t, len * dur * 0.95, 0.07, 1300, 0.2, "bandpass", 2);
  } else if (loop === 0 && inBar % 4 === 0) {
    // intro: solo campanelle sull'accordo
    voice("sine", hz(chord[(bar + inBar / 4) % 3] + 24), t, len * 3, 0.05, 20000, 0.6);
  }
  // zampogna: bordone di Re e La
  if (zampogna && inBar === 0) {
    voice("sawtooth", hz(38), t, len * 16, 0.05, 700, 0, "lowpass", 2);
    voice("sawtooth", hz(45), t, len * 16, 0.04, 900, 0, "lowpass", 2);
  }
}

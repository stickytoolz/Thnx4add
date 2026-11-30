// Page tracks: little chiptune loops generated from code, so every song is original.
// People can also pick their own audio file (only something they own the rights to).
import { seeded, pick } from "./util.js";

let ctx = null;
let timer = null;
let playing = null;
let fileAudio = null;
let master = null;
let analyser = null;
let freqData = null;
let startedAt = 0;
let gainRef = 0.2;
let fakeBars = false;
const listeners = new Set();

// Browsers keep sound off until the visitor has tapped or pressed a key on the site.
// If a song was asked to play before that, it starts on their first tap.
let waitingForTap = false;
function startOnFirstTap() {
  if (waitingForTap) return;
  waitingForTap = true;
  const go = () => {
    waitingForTap = false;
    ["pointerdown", "keydown", "touchend"].forEach((ev) => window.removeEventListener(ev, go, true));
    if (ctx && ctx.state === "suspended") ctx.resume();
    if (fileAudio && fileAudio.paused) fileAudio.play().catch(() => {});
  };
  ["pointerdown", "keydown", "touchend"].forEach((ev) => window.addEventListener(ev, go, true));
}

/** True when the browser is still holding the sound until the first tap. */
export const needsTap = () => waitingForTap;

/** Sets up the sound output once: everything goes through one analyser so the players can show live bars. */
function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.7;
    analyser.minDecibels = -88;
    analyser.maxDecibels = -38;
    freqData = new Uint8Array(analyser.frequencyBinCount);
    master.connect(analyser).connect(ctx.destination);
  }
  if (ctx.state === "suspended") {
    ctx.resume();
    if (!navigator.userActivation?.hasBeenActive) startOnFirstTap();
  }
  return ctx;
}

/** Live loudness for n bars (0..1), low notes on the left. Empty when nothing plays. */
export function levels(n) {
  const out = new Array(n).fill(0);
  if (playing && fakeBars) {
    // a made-up but lively beat (about 120 beats a minute)
    const t = (fileAudio?.currentTime || performance.now() / 1000) * 2;
    const kick = Math.pow(1 - (t % 1), 3);
    return out.map((_, i) => Math.min(1, 0.18 + kick * (0.8 - i * 0.07) + Math.random() * 0.35 * (0.6 + Math.sin(t * 3.1 + i) * 0.4)));
  }
  if (!playing || !analyser) return out;
  analyser.getByteFrequencyData(freqData);
  const bins = freqData.length;
  for (let i = 0; i < n; i++) {
    // spread bars across the useful part of the spectrum, more detail in the lows
    const a = Math.floor(Math.pow(i / n, 1.6) * bins * 0.7);
    const b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / n, 1.6) * bins * 0.7));
    let sum = 0;
    for (let k = a; k < b; k++) sum += freqData[k];
    out[i] = sum / (b - a) / 255;
  }
  // auto-level: bars use the full height whether a song is loud or quiet
  const top = Math.max(...out);
  gainRef = Math.max(top, gainRef * 0.97, 0.08);
  return out.map((v) => Math.min(1, Math.pow(v / gainRef, 0.85) * (0.8 + 0.2 * Math.random())));
}

/** Seconds since the current song started. */
export function elapsed() {
  if (!playing) return 0;
  if (fileAudio) return fileAudio.currentTime || 0;
  return ctx ? Math.max(0, ctx.currentTime - startedAt) : 0;
}

export const nowPlaying = () => playing;

const SCALES = {
  happy: [0, 2, 4, 7, 9, 12, 14, 16],
  moody: [0, 3, 5, 7, 10, 12, 15, 17],
  dreamy: [0, 2, 4, 6, 7, 11, 12, 14],
  punk: [0, 3, 5, 6, 7, 10, 12, 15],
};

/** Builds a song from its seed: tempo, scale, lead melody, bass and a beat. */
export function makeTrack(seed, mood = "") {
  const r = seeded("tr" + seed);
  const scaleName = SCALES[mood] ? mood : pick(r, Object.keys(SCALES));
  const scale = SCALES[scaleName];
  const root = 52 + Math.floor(r() * 10);
  const bpm = 96 + Math.floor(r() * 70);
  const motif = Array.from({ length: 8 }, () => (r() > 0.18 ? pick(r, scale) : null));
  const lead = [];
  for (let bar = 0; bar < 4; bar++) motif.forEach((n, i) => lead.push(n === null ? null : n + (bar === 2 && i % 2 ? 2 : 0) + (bar === 3 && i > 5 ? -2 : 0)));
  const prog = [0, pick(r, [5, 7, 3]), pick(r, [3, 9, 8]), pick(r, [7, 5, 10])];
  return { seed, scaleName, root, bpm, lead, prog, wave: pick(r, ["square", "triangle", "sawtooth"]) };
}

const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);

function note(t, m, len, type, vol) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq(m);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + len + 0.02);
}

function noise(t, len, vol) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * len), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = vol;
  s.buffer = buf;
  s.connect(g).connect(master);
  s.start(t);
}

export function isPlaying(key) {
  return playing === key;
}

export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function notify() {
  listeners.forEach((fn) => fn(playing));
}

export function stop() {
  clearInterval(timer);
  timer = null;
  if (fileAudio) {
    fileAudio.pause();
    fileAudio = null;
  }
  playing = null;
  notify();
}

/** Plays an uploaded song (a data: URL the user picked). */
export function playFile(key, src) {
  stop();
  if (!/^data:audio\//.test(String(src))) return;
  fileAudio = new Audio(src);
  fileAudio.loop = true;
  fileAudio.volume = 0.6;
  try {
    audio();
    ctx.createMediaElementSource(fileAudio).connect(master);
  } catch { /* bars just stay still */ }
  fileAudio.play().catch(() => startOnFirstTap());
  playing = key;
  notify();
}

/** Plays a song preview from Apple (on repeat, like an old page song).
 *  The bars follow the real sound when Apple's server allows it; otherwise they dance to a beat. */
export function playUrl(key, url) {
  stop();
  if (!/^https:\/\/audio-ssl\.itunes\.apple\.com\//.test(String(url))) return;
  const start = (cors) => {
    const a = new Audio();
    if (cors) a.crossOrigin = "anonymous";
    a.src = url;
    a.loop = true;
    a.volume = 0.7;
    fileAudio = a;
    fakeBars = !cors;
    if (cors) {
      try { audio(); ctx.createMediaElementSource(a).connect(master); } catch { fakeBars = true; }
    }
    a.addEventListener("error", () => {
      // Apple didn't allow reading the sound: play it plainly instead
      if (cors && fileAudio === a && playing === key) { a.pause(); start(false); }
    }, { once: true });
    a.play().catch((e) => { if (e?.name === "NotAllowedError") startOnFirstTap(); });
  };
  playing = key;
  start(true);
  notify();
}

/** Plays a generated track on a loop. */
export function play(key, track) {
  stop();
  audio();
  const step = 60 / track.bpm / 2;
  let i = 0;
  let next = ctx.currentTime + 0.05;
  startedAt = next;
  const vol = 0.06;
  const schedule = () => {
    while (next < ctx.currentTime + 0.25) {
      const pos = i % track.lead.length;
      const bar = Math.floor(pos / 8);
      const n = track.lead[pos];
      if (n !== null) note(next, track.root + 12 + n, step * 0.9, track.wave, vol);
      if (pos % 4 === 0) note(next, track.root - 12 + track.prog[bar], step * 3.6, "triangle", vol * 1.6);
      if (pos % 4 === 0) note(next, 36, 0.12, "sine", vol * 3);
      if (pos % 4 === 2) noise(next, 0.08, vol * 1.2);
      if (pos % 2 === 1) noise(next, 0.02, vol * 0.5);
      next += step;
      i++;
    }
  };
  schedule();
  timer = setInterval(schedule, 80);
  playing = key;
  notify();
}

export const TRACK_NAMES = ["Glitter Static", "Mall Rat Anthem", "Dial Tone Heart", "Burned CD Summer", "Away Message", "Lip Gloss Riot", "Skate Park Sunset", "Basement Show", "Flip Phone Love", "Neon Bedroom", "Mixtape Side B", "Late Night Login", "Bubble Font", "Parking Lot Prom", "Rewind Button", "Pixel Crush"];

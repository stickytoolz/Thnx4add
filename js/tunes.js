// Page tracks: little chiptune loops generated from code, so every song is original.
// People can also pick their own audio file (only something they own the rights to).
import { seeded, pick } from "./util.js";

let ctx = null;
let timer = null;
let playing = null;
let fileAudio = null;
const listeners = new Set();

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
  o.connect(g).connect(ctx.destination);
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
  s.connect(g).connect(ctx.destination);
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
  fileAudio.play().catch(() => {});
  playing = key;
  notify();
}

/** Plays a generated track on a loop. */
export function play(key, track) {
  stop();
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  const step = 60 / track.bpm / 2;
  let i = 0;
  let next = ctx.currentTime + 0.05;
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

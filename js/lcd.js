// The "digital screen" inside every music player: glowing dot letters that scroll,
// plus bars that bounce to whatever is playing. The dot font below is our own 5x7 design.
import * as T from "./tunes.js";

// Each letter is 7 rows; each row is 5 dots written as bits (16 = left dot, 1 = right dot).
const FONT = {
  A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14],
  D: [28, 18, 17, 17, 17, 18, 28], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17], N: [17, 17, 25, 21, 19, 17, 17], O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 21, 10], X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 17, 10, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
  0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 2, 4, 8, 31],
  3: [31, 2, 4, 2, 1, 17, 14], 4: [2, 6, 10, 18, 31, 2, 2], 5: [31, 16, 30, 1, 1, 17, 14],
  6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 2, 12],
  " ": [0, 0, 0, 0, 0, 0, 0], ".": [0, 0, 0, 0, 0, 12, 12], ",": [0, 0, 0, 0, 12, 4, 8],
  "!": [4, 4, 4, 4, 4, 0, 4], "?": [14, 17, 1, 2, 4, 0, 4], "'": [12, 4, 8, 0, 0, 0, 0],
  "-": [0, 0, 0, 31, 0, 0, 0], ":": [0, 12, 12, 0, 12, 12, 0], "&": [12, 18, 20, 8, 21, 18, 13],
  "/": [0, 1, 2, 4, 8, 16, 0], "+": [0, 4, 4, 31, 4, 4, 0], "(": [2, 4, 8, 8, 8, 4, 2],
  ")": [8, 4, 2, 2, 2, 4, 8], "#": [10, 10, 31, 10, 31, 10, 10], "*": [0, 4, 21, 14, 21, 4, 0],
  '"': [10, 10, 10, 0, 0, 0, 0], "♥": [0, 10, 31, 31, 14, 4, 0], "♪": [6, 5, 5, 4, 12, 28, 24],
  "_": [0, 0, 0, 0, 0, 0, 31], "~": [0, 0, 8, 21, 2, 0, 0], "=": [0, 0, 31, 0, 31, 0, 0],
};

/** Turns any text into the letters our dot font knows. */
function glyphs(text) {
  return [...String(text).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase()].map((ch) => FONT[ch] || (ch.trim() ? FONT["?"] : FONT[" "]));
}

const CELL = 2.2; // one dot every 2.2 screen pixels (small, crisp letters)
const DOT = CELL * 0.74; // the lit part of each dot, leaving a thin dark gap
const ROWS = 18; // two 7-dot lines with gaps
const COLORS = { bg: "#060606", ghost: "rgba(255,255,255,0.045)", lit: "#ffffff", dim: "#b9b9b9", by: "#a9a9a9", hot: "#ffd23a", peak: "#ff3b3b", bar: "#4fd64f", barDim: "#2f6e2f" };

const state = new WeakMap(); // canvas -> { w, ghost, peaks }

function setup(cv) {
  const w = Math.max(60, Math.floor(cv.clientWidth));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let st = state.get(cv);
  if (!st || st.w !== w || st.dpr !== dpr) {
    cv.width = w * dpr;
    cv.height = Math.round(ROWS * CELL * dpr);
    const cols = Math.floor(w / CELL);
    // unlit dots are drawn once and reused, like the faint grid on an old screen
    const ghost = document.createElement("canvas");
    ghost.width = cv.width;
    ghost.height = cv.height;
    const g = ghost.getContext("2d");
    g.scale(dpr, dpr);
    g.fillStyle = COLORS.bg;
    g.fillRect(0, 0, w, ROWS * CELL);
    g.fillStyle = COLORS.ghost;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < cols; x++) g.fillRect(x * CELL, y * CELL, DOT, DOT);
    st = { w, dpr, cols, ghost, peaks: st?.peaks || [] };
    state.set(cv, st);
  }
  return st;
}

function drawText(c, gl, col0, row0, colMin, colMax, color) {
  c.fillStyle = color;
  gl.forEach((g, i) => {
    const cx = col0 + i * 6;
    if (cx + 5 < colMin || cx > colMax) return;
    for (let r = 0; r < 7; r++) {
      const bits = g[r];
      if (!bits) continue;
      for (let k = 0; k < 5; k++) {
        const x = cx + k;
        if (bits & (16 >> k) && x >= colMin && x < colMax) c.fillRect(x * CELL, (row0 + r) * CELL, DOT, DOT);
      }
    }
  });
}

const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Draws one player's screen. `live` is true when this player's song is the one playing. */
export function drawScreen(cv, live) {
  const marquee = cv.dataset.marquee === "1";
  if (!cv.isConnected || !cv.clientWidth) return;
  const st = setup(cv);
  const c = cv.getContext("2d");
  c.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
  c.drawImage(st.ghost, 0, 0, st.w, ROWS * CELL);

  const bars = st.cols < 70 ? 5 : 7;
  const eqCols = bars * 3;
  const textEnd = st.cols - eqCols - 2;
  const title = glyphs(cv.dataset.title || "Untitled");
  const by = glyphs(cv.dataset.by || "");
  const t = performance.now() / 1000;

  // A line that doesn't fit scrolls across by itself (each line on its own), so the
  // whole song name and artist can always be read.
  let overflow = false;
  const line = (gl, row, end, color) => {
    const cols = gl.length * 6;
    if (cols <= end - 1) return drawText(c, gl, 1, row, 0, end, color);
    overflow = true;
    const loop = cols + 12;
    const off = Math.floor((t * 12) % loop);
    drawText(c, gl, 1 - off, row, 0, end, color);
    drawText(c, gl, 1 - off + loop, row, 0, end, color);
  };

  if (marquee) {
    // classic scrolling sign: comes in from the right, slides off the left, repeats
    const titleCols = title.length * 6;
    const loop = Math.max(titleCols + 18, textEnd + 1);
    const x = textEnd - Math.floor((t * 14) % loop);
    drawText(c, title, x, 1, 0, textEnd, COLORS.lit);
    drawText(c, title, x + loop, 1, 0, textEnd, COLORS.lit);
  } else line(title, 1, textEnd, COLORS.lit);

  // line 2: who made it, with a running clock while playing
  const timeCols = live ? 31 : 0;
  line(by, 10, textEnd - timeCols, COLORS.by);
  if (live) drawText(c, glyphs(clock(T.elapsed())), textEnd - 30, 10, 0, textEnd, COLORS.hot);
  cv.dataset.overflow = overflow ? "1" : "";

  // the bouncing bars
  const lv = live ? T.levels(bars) : new Array(bars).fill(0);
  const x0 = st.cols - eqCols;
  for (let b = 0; b < bars; b++) {
    const h = live ? Math.max(1, Math.round(lv[b] * (ROWS - 2))) : 1;
    const peak = (st.peaks[b] = Math.max(h, (st.peaks[b] || 0) - (live ? 0.25 : 1)));
    for (let y = 0; y < h; y++) {
      const row = ROWS - 1 - y;
      c.fillStyle = y > 12 ? COLORS.peak : y > 9 ? COLORS.hot : live ? COLORS.bar : COLORS.barDim;
      c.fillRect((x0 + b * 3) * CELL, row * CELL, CELL + DOT, DOT);
    }
    if (live && peak > h) {
      c.fillStyle = COLORS.peak;
      c.fillRect((x0 + b * 3) * CELL, (ROWS - 1 - Math.floor(peak)) * CELL, CELL + DOT, DOT);
    }
  }
}

// ---------- keep every screen on the page fresh ----------
let raf = 0;
const resizer = typeof ResizeObserver !== "undefined" ? new ResizeObserver((es) => es.forEach((e) => paint(e.target))) : null;

function paint(cv) {
  const p = cv.closest(".player");
  drawScreen(cv, !!p && T.isPlaying(p.dataset.trackKey));
}

/** Starts watching the screens inside `root` so they draw right away and redraw on resize. */
export function watchScreens(root) {
  root.querySelectorAll("canvas.lcd-screen").forEach((cv) => {
    paint(cv);
    resizer?.observe(cv);
  });
}

// the scrolling screens on top of Apple / Spotify / YouTube / SoundCloud players
setInterval(() => {
  if (document.hidden) return;
  // scrolling signs, and long names on players that aren't playing right now
  document.querySelectorAll('canvas.lcd-screen[data-marquee="1"], canvas.lcd-screen[data-overflow="1"]').forEach((cv) => {
    const p = cv.closest(".player");
    if (!(p && T.isPlaying(p.dataset.trackKey))) drawScreen(cv, false);
  });
}, 70);

function tick() {
  raf = 0;
  const key = T.nowPlaying();
  if (!key) return;
  document.querySelectorAll(".player.is-playing canvas.lcd-screen").forEach((cv) => drawScreen(cv, true));
  // big players: move the time bar, and roll on to the next song at the end
  document.querySelectorAll(".player.bp.is-playing").forEach((bp) => {
    const dur = Number(bp.dataset.dur) || 120;
    const e = T.elapsed();
    bp.querySelector(".bp-cur").textContent = clock(Math.min(e, dur));
    bp.querySelector(".bp-bar i").style.width = `${Math.min(100, (e / dur) * 100)}%`;
    if (e >= dur) bp.querySelector("[data-act=next]")?.click();
  });
  raf = requestAnimationFrame(tick);
}

T.onChange((key) => {
  document.querySelectorAll("canvas.lcd-screen").forEach(paint);
  if (key && !raf) raf = requestAnimationFrame(tick);
});
window.addEventListener("resize", () => document.querySelectorAll("canvas.lcd-screen").forEach(paint));

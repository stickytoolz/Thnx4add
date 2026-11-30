// Videos: people paste YouTube links (shown with YouTube's privacy-friendly player).
// Demo videos are "clips" made by our own code: a moving picture that dances to an
// original tune, so nothing in the demo is anyone else's video.
import { esc, ago, num } from "./util.js";
import { parseMusicLink, embedHtml } from "./musiclinks.js";
import * as S from "./store.js";
import * as T from "./tunes.js";
import { nameLink } from "./ui.js";
import { watchScreens } from "./lcd.js";

const STYLES = ["bars", "rings", "stars", "waves"];

export function videoCard(v, { withBy = true } = {}) {
  const by = S.user(v.by);
  const head = `<div class="vid-meta"><b class="vid-title">${esc(v.title || "Untitled")}</b>${withBy ? `<span class="tiny">by ${nameLink(by)}</span>` : ""}<span class="tiny">${num(v.views || 0)} views · ${ago(v.ts)}</span></div>`;
  if (v.kind === "yt") {
    const html = embedHtml({ embed: v.embed, name: v.title }, "Video");
    return html ? `<div class="vid-card">${html.replace('height="200"', 'height="220"')}${head}</div>` : "";
  }
  return `<div class="vid-card"><div class="clip" data-clip="${esc(v.id)}" data-seed="${esc(v.seed)}" data-style="${esc(v.style || "bars")}">
      <canvas class="clip-canvas" aria-hidden="true"></canvas>
      <div class="clip-title">${esc(v.title || "")}</div>
      <button class="clip-play" aria-label="Play ${esc(v.title || "video")}">▶</button>
    </div>${head}</div>`;
}

/** Checks a pasted YouTube link. Returns { embed } or { error }. */
export function parseVideoLink(raw) {
  const r = parseMusicLink(raw);
  if (r.error) return { error: r.error.includes("YouTube") ? r.error : "Paste a YouTube video link, like youtube.com/watch?v=…" };
  if (r.service !== "youtube") return { error: "Videos have to be YouTube links for now." };
  return { embed: r.embed };
}

let raf = 0;
function draw(cv, style, live, seed) {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w) return;
  const dpr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = performance.now() / 1000;
  const hue = [...String(seed)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360;
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `hsl(${hue},70%,18%)`);
  g.addColorStop(1, `hsl(${(hue + 60) % 360},70%,10%)`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const lv = live ? T.levels(24) : Array.from({ length: 24 }, (_, i) => 0.15 + 0.1 * Math.sin(i + t));
  if (style === "bars") {
    const bw = w / 24;
    lv.forEach((v, i) => {
      c.fillStyle = `hsl(${(hue + i * 8) % 360},90%,60%)`;
      const bh = v * h * 0.8;
      c.fillRect(i * bw + 2, h - bh, bw - 4, bh);
    });
  } else if (style === "rings") {
    lv.slice(0, 8).forEach((v, i) => {
      c.strokeStyle = `hsla(${(hue + i * 30) % 360},90%,65%,.8)`;
      c.lineWidth = 3;
      c.beginPath();
      c.arc(w / 2, h / 2, 12 + i * 14 + v * 30, 0, Math.PI * 2);
      c.stroke();
    });
  } else if (style === "stars") {
    for (let i = 0; i < 60; i++) {
      const a = i * 2.39996 + t * 0.3, rr = ((i * 37) % 100) / 100 * Math.max(w, h) * (0.6 + lv[i % 24] * 0.6);
      c.fillStyle = `hsla(${(hue + i * 5) % 360},90%,75%,${0.4 + lv[i % 24] * 0.6})`;
      c.fillRect(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr * 0.6, 3, 3);
    }
  } else {
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = `hsla(${(hue + k * 50) % 360},90%,65%,.9)`;
      c.lineWidth = 3;
      c.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const v = lv[Math.floor((x / w) * 23)];
        const y = h / 2 + Math.sin(x / 30 + t * 2 + k) * (10 + v * h * 0.35);
        x ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    }
  }
}

function loop() {
  raf = 0;
  const key = T.nowPlaying();
  document.querySelectorAll(".clip").forEach((el) => {
    const live = key === "vid:" + el.dataset.clip;
    el.classList.toggle("is-playing", live);
    draw(el.querySelector("canvas"), el.dataset.style, live, el.dataset.seed);
  });
  if (document.querySelector(".clip")) raf = requestAnimationFrame(loop);
}

/** Makes the clips on the page move and play. */
export function wireVideos(root) {
  watchScreens(root);
  root.querySelectorAll(".clip").forEach((el) => {
    el.querySelector(".clip-play").addEventListener("click", () => {
      const key = "vid:" + el.dataset.clip;
      if (T.isPlaying(key)) return T.stop();
      T.play(key, T.makeTrack(el.dataset.seed));
      const v = S.data().videos?.find((x) => x.id === el.dataset.clip);
      if (v) { v.views = (v.views || 0) + 1; S.act("video_view", v.id); }
    });
  });
  if (!raf && root.querySelector(".clip")) raf = requestAnimationFrame(loop);
}

T.onChange((key) => document.querySelectorAll(".clip").forEach((el) => {
  const on = key === "vid:" + el.dataset.clip;
  const b = el.querySelector(".clip-play");
  if (b) b.textContent = on ? "❚❚" : "▶";
}));

export { STYLES };

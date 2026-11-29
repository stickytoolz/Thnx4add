// Shared building blocks used across pages.
import { esc, safeImg, ago } from "./util.js";
import { avatar, badge, photo } from "./art.js";
import * as S from "./store.js";
import * as T from "./tunes.js";

export function picOf(u) {
  if (!u) return avatar("nobody");
  const own = safeImg(u.avatar);
  if (own) return own;
  return u.kind === "band" ? badge(u.handle, u.name) : u.kind === "mascot" ? mascotPic() : avatar(u.handle);
}

let mascot = null;
function mascotPic() {
  if (mascot) return mascot;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="#c6ff3d"/>
<path d="M22 22h84a12 12 0 0 1 12 12v44a12 12 0 0 1-12 12H58l-24 18 4-18H22a12 12 0 0 1-12-12V34a12 12 0 0 1 12-12z" fill="#ff2e88" stroke="#1a0b2e" stroke-width="5"/>
<circle cx="48" cy="52" r="7" fill="#fff"/><circle cx="80" cy="52" r="7" fill="#fff"/><circle cx="49" cy="53" r="3.5" fill="#1a0b2e"/><circle cx="81" cy="53" r="3.5" fill="#1a0b2e"/>
<path d="M50 68q14 12 28 0" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;
  mascot = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  return mascot;
}

export function photoSrc(p) {
  if (String(p.src).startsWith("gen:")) return photo(p.src.slice(4));
  return safeImg(p.src);
}

export const link = (u) => (u ? `#/u/${encodeURIComponent(u.handle)}` : "#/");

export function pic(u, size = "md", withLink = true) {
  const img = `<img class="pic pic-${size}" src="${picOf(u)}" alt="${esc(u?.name || "")}" loading="lazy">`;
  return withLink && u ? `<a href="${link(u)}" class="pic-link">${img}</a>` : img;
}

export function nameLink(u) {
  if (!u) return `<span class="muted">someone</span>`;
  return `<a href="${link(u)}" class="name-link">${esc(u.name)}</a>${u.kind === "band" ? ' <span class="tag tag-band">band</span>' : ""}${u.kind === "mascot" ? ' <span class="tag tag-mascot">mascot</span>' : ""}`;
}

export function onNowBadge(u) {
  if (!u) return "";
  const live = u.onNow || u.id === S.me()?.id;
  return live ? `<span class="on-now"><i></i>On now</span>` : `<span class="seen">Seen ${ago(u.lastLogin)}</span>`;
}

/** A card with a person's pic and name, used in Top 8, friends lists, browse, etc. */
export function personCard(u, extra = "") {
  return `<div class="person">${pic(u, "md")}<div class="person-name">${nameLink(u)}</div>${extra}</div>`;
}

export function trackKey(u, i = 0) {
  return `${u.id}:${i}`;
}

/** The little music player that sits on a page. */
export function player(u, track, key, label = "Page Track") {
  const playing = T.isPlaying(key);
  return `<div class="player ${playing ? "is-playing" : ""}" data-track-key="${esc(key)}" data-user="${esc(u.id)}" data-seed="${esc(track.seed || "")}" data-file="${track.file ? "1" : ""}">
    <button class="play-btn" data-act="play" aria-label="${playing ? "Pause" : "Play"}">${playing ? "❚❚" : "▶"}</button>
    <div class="player-info"><div class="player-label">${esc(label)}</div><div class="player-song">${esc(track.name || "Untitled")}</div><div class="player-by">${esc(track.by || u.name)}</div></div>
    <div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
  </div>`;
}

export function wirePlayers(root, onPlay) {
  root.querySelectorAll(".player [data-act=play]").forEach((b) => {
    b.addEventListener("click", () => {
      const box = b.closest(".player");
      const key = box.dataset.trackKey;
      if (T.isPlaying(key)) return T.stop();
      const u = S.user(box.dataset.user);
      if (box.dataset.file && u?.track?.file) T.playFile(key, u.track.file);
      else T.play(key, T.makeTrack(box.dataset.seed));
      onPlay?.(u, key);
    });
  });
}

T.onChange((key) => {
  document.querySelectorAll(".player").forEach((p) => {
    const on = p.dataset.trackKey === key;
    p.classList.toggle("is-playing", on);
    const b = p.querySelector(".play-btn");
    if (b) {
      b.textContent = on ? "❚❚" : "▶";
      b.setAttribute("aria-label", on ? "Pause" : "Play");
    }
  });
});

export function box(title, body, cls = "", right = "") {
  return `<section class="box ${cls}"><header class="box-head"><h2>${title}</h2>${right}</header><div class="box-body">${body}</div></section>`;
}

export function empty(text) {
  return `<p class="empty">${text}</p>`;
}

export function needSignIn() {
  return `<div class="page narrow">${box("Sign in first", `<p>You need to be signed in to do that.</p><p><a class="btn" href="#/signin">Sign in</a> <a class="btn btn-alt" href="#/signup">Make a page</a></p>`)}</div>`;
}

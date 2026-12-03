// Shared building blocks used across pages.
import { esc, safeImg, ago, toast, num } from "./util.js";
import { avatar, badge, photo } from "./art.js";
import * as S from "./store.js";
import * as T from "./tunes.js";
import { watchScreens } from "./lcd.js";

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
  return `<a href="${link(u)}" class="name-link">${esc(u.name)}</a>${u.kind === "band" ? ` <span class="tag tag-band">${ACTS[actOf(u)].tag}</span>` : ""}${u.kind === "mascot" ? ' <span class="tag tag-mascot">mascot</span>' : ""}${u.founder ? ' <span class="tag tag-founder">founder</span>' : ""}`;
}

export function onNowBadge(u) {
  if (!u) return "";
  const live = u.onNow || u.id === S.me()?.id;
  return live ? `<span class="on-now"><i></i><b>Online Now!</b></span>` : `<span class="seen">Seen ${ago(u.lastLogin)}</span>`;
}

/** A card with a person's pic and name, used in Top 7, friends lists, browse, etc. */
export function personCard(u, extra = "") {
  return `<div class="person">${pic(u, "md")}<div class="person-name">${nameLink(u)}</div>${extra}</div>`;
}

/** Music pages can be a band, a solo artist or a DJ. */
export const ACTS = {
  band: { tag: "band", one: "Band", many: "Bands", songs: "Songs", about: "About the band", members: "Members" },
  artist: { tag: "artist", one: "Artist", many: "Artists", songs: "Songs", about: "About the artist", members: "Who plays" },
  dj: { tag: "DJ", one: "DJ", many: "DJs", songs: "Mixes", about: "About the DJ", members: "Behind the decks" },
  comedian: { tag: "comedy", one: "Comedian", many: "Comedians", songs: "Sets", about: "About the comedian", members: "Who's on stage" },
  filmmaker: { tag: "film", one: "Filmmaker", many: "Filmmakers", songs: "Films", about: "About the filmmaker", members: "The crew" },
};
export const MUSIC_ACTS = ["band", "artist", "dj"];
export const isMusic = (u) => u?.kind === "band" && MUSIC_ACTS.includes(actOf(u));
export const actOf = (u) => (u?.band && ACTS[u.band.act] ? u.band.act : "band");

/** The "+add to my page+" and "+go to page+" buttons on a song. */
export function songChips(owner, song, withPage = true) {
  const m = S.me();
  const mine = m?.track && !m.track.embed && !m.track.file && m.track.seed === song.seed;
  return `${m && m.id !== owner.id ? (mine ? `<span class="p-chip done">on my page</span>` : `<button class="p-chip" data-act="addsong" data-owner="${esc(owner.id)}" data-seed="${esc(song.seed)}" data-name="${esc(song.name)}">add to my page</button>`) : ""}${withPage ? `<a class="p-chip" href="${link(owner)}">view page</a>` : ""}`;
}

/** How long a made-up song is, in seconds (1:30 to 3:20), so the time bar has an end. */
export const songLength = (seed) => 90 + ([...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 110);
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The big player on music pages: cover, back/play/skip, a time bar, and the full track list. */
export function bigPlayer(owner, label = "") {
  // our tunes, plus Apple Music songs (played as a 30-second preview)
  const songs = owner.band.songs.map((s, i) => ({ s, i })).filter((x) => !x.s.embed || (x.s.service === "apple" && x.s.preview));
  const durOf = (s) => (s.preview ? 30 : songLength(s.seed));
  if (!songs.length) return "";
  const first = songs[0];
  const total = owner.band.songs.reduce((a, s) => a + (s.plays || 0), 0);
  const word = actOf(owner) === "dj" ? "mix" : "song";
  const playingKey = songs.map((x) => trackKey(owner, x.i)).find((k) => T.isPlaying(k));
  const cur = playingKey ? songs.find((x) => trackKey(owner, x.i) === playingKey) : first;
  const playing = !!playingKey;
  return `<div class="player bp ${playing ? "is-playing" : ""}" data-track-key="${esc(trackKey(owner, cur.i))}" data-user="${esc(owner.id)}" data-seed="${esc(cur.s.seed || "")}" data-dur="${durOf(cur.s)}" data-preview="${esc(cur.s.preview || "")}" data-file="">
    <div class="bp-top">
      <img class="bp-art" src="${picOf(owner)}" alt="">
      <div class="bp-main">
        <div class="bp-row">
          <div class="bp-controls">
            <button class="bp-skip" data-act="prev" aria-label="Previous ${word}">⏮</button>
            <button class="play-btn" data-act="play" aria-label="${playing ? "Pause" : "Play"}">${playing ? "❚❚" : "▶"}</button>
            <button class="bp-skip" data-act="next" aria-label="Next ${word}">⏭</button>
          </div>
          <span class="player-label">${esc(label || `${ACTS[actOf(owner)].one} player`)}</span>
        </div>
        <div class="lcd"><canvas class="lcd-screen" data-title="${esc(cur.s.name)}" data-by="${esc(owner.name)}" aria-hidden="true"></canvas></div>
        <div class="bp-time"><span class="bp-cur">00:00</span><div class="bp-bar"><i></i></div><span class="bp-dur">${mmss(songLength(cur.s.seed))}</span></div>
      </div>
    </div>
    <ol class="bp-list">${songs.map(({ s, i }) => `<li class="${i === cur.i ? "on" : ""}" data-i="${i}"><button class="bp-pick" data-i="${i}" data-seed="${esc(s.seed || "")}" data-name="${esc(s.name)}" data-preview="${esc(s.preview || "")}" data-dur="${durOf(s)}"><span class="bp-name">${esc(s.name)}</span><span class="bp-by">by ${esc(owner.name)}</span></button><span class="bp-plays">${num(s.plays || 0)} plays</span><span class="bp-chips">${songChips(owner, s, false)}</span></li>`).join("")}</ol>
    <div class="bp-foot"><span>Plays today: <b>${num(owner.band.playsToday)}</b></span><span>Total plays: <b>${num(total)}</b></span></div>
  </div>`;
}

function wireBigPlayers(root) {
  root.querySelectorAll(".player.bp").forEach((bp) => {
    const items = [...bp.querySelectorAll(".bp-pick")];
    const select = (btn, autoplay) => {
      const owner = S.user(bp.dataset.user);
      const i = Number(btn.dataset.i);
      bp.dataset.trackKey = trackKey(owner, i);
      bp.dataset.seed = btn.dataset.seed;
      bp.dataset.preview = btn.dataset.preview || "";
      bp.dataset.dur = btn.dataset.dur || songLength(btn.dataset.seed);
      const cv = bp.querySelector(".lcd-screen");
      cv.dataset.title = btn.dataset.name;
      bp.querySelector(".bp-dur").textContent = mmss(Number(bp.dataset.dur));
      bp.querySelector(".bp-cur").textContent = "00:00";
      bp.querySelector(".bp-bar i").style.width = "0%";
      bp.querySelectorAll(".bp-list li").forEach((li) => li.classList.toggle("on", li.dataset.i === btn.dataset.i));
      if (autoplay) bp.querySelector("[data-act=play]").click();
      else T.stop();
    };
    const step = (d) => {
      const at = items.findIndex((b) => trackKey(S.user(bp.dataset.user), Number(b.dataset.i)) === bp.dataset.trackKey);
      select(items[(at + d + items.length) % items.length], true);
    };
    items.forEach((b) => b.addEventListener("click", () => select(b, true)));
    bp.querySelector("[data-act=prev]").addEventListener("click", () => step(-1));
    bp.querySelector("[data-act=next]").addEventListener("click", () => step(1));
  });
}

export function trackKey(u, i = 0) {
  return `${u.id}:${i}`;
}

/** The music player: a play button, a glowing dot screen that scrolls the song name, and live bars.
 *  `side` is optional extra buttons shown on the right (like "add to my page"). */
export function player(u, track, key, label = "Page Track", side = "") {
  const playing = T.isPlaying(key);
  const title = track.name || "Untitled";
  const by = track.by || u.name;
  return `<div class="player ${playing ? "is-playing" : ""}" data-track-key="${esc(key)}" data-user="${esc(u.id)}" data-seed="${esc(track.seed || "")}" data-file="${track.file ? "1" : ""}" data-preview="${esc(track.preview || "")}">
    <button class="play-btn" data-act="play" aria-label="${playing ? "Pause" : "Play"} ${esc(title)}">${playing ? "❚❚" : "▶"}</button>
    <div class="lcd"><canvas class="lcd-screen" data-title="${esc(title)}" data-by="${esc(by)}" aria-hidden="true"></canvas><span class="sr-only">${esc(label)}: ${esc(title)} by ${esc(by)}</span></div>
    <div class="player-side"><span class="player-label">${esc(label)}</span>${side}</div>
  </div>`;
}

export function wirePlayers(root, onPlay) {
  watchScreens(root);
  wireBigPlayers(root);
  root.querySelectorAll("[data-act=addsong]").forEach((b) => b.addEventListener("click", () => {
    const m = S.me();
    const owner = S.user(b.dataset.owner);
    if (!m || !owner) return;
    const src = owner.band?.songs?.find((x) => (x.seed && x.seed === b.dataset.seed) || x.name === b.dataset.name);
    m.track = src?.preview
      ? { seed: "", name: src.name, by: owner.name, from: owner.id, file: "", service: "apple", embed: src.embed, link: src.link, preview: src.preview }
      : { seed: b.dataset.seed, name: b.dataset.name, by: owner.name, from: owner.id, file: "" };
    S.save();
    toast(`"${b.dataset.name}" is now your Page Track!`);
    b.outerHTML = `<span class="p-chip done">on my page</span>`;
  }));
  root.querySelectorAll(".player [data-act=play]").forEach((b) => {
    b.addEventListener("click", () => {
      const box = b.closest(".player");
      const key = box.dataset.trackKey;
      if (T.isPlaying(key)) return T.stop();
      const u = S.user(box.dataset.user);
      if (box.dataset.preview) T.playUrl(key, box.dataset.preview);
      else if (box.dataset.file && u?.track?.file) T.playFile(key, u.track.file);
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

/** Founder-only "Remove" button for any post (comment, Blast, pic, topic…). */
export function modBtn(id, by) {
  if (!S.isFounder() || !id || by === S.me()?.id) return "";
  return `<button class="link-btn mod-btn" data-mod="${esc(id)}" title="Founder: remove this">🛡 Remove</button>`;
}
/** Founder-only button to remove one reply inside a blog post / pic / topic / group board. */
export function modReplyBtn(id, list, index, by) {
  if (!S.isFounder() || by === S.me()?.id) return "";
  return `<button class="link-btn mod-btn" data-modreply="${esc(id)}" data-list="${list}" data-index="${index}" title="Founder: remove this reply">🛡 Remove</button>`;
}

export function box(title, body, cls = "", right = "") {
  return `<section class="box ${cls}"><header class="box-head"><h2>${title}</h2>${right}</header><div class="box-body">${body}</div></section>`;
}

export function empty(text) {
  return `<p class="empty">${text}</p>`;
}

export function needSignIn() {
  return `<div class="page narrow">${box("Sign in first", `<p>You need to be signed in to do that.</p><p><a class="btn" href="#/signin">Sign in</a> <a class="btn btn-alt" href="#/signup">Make a page</a></p>`)}</div>`;
}

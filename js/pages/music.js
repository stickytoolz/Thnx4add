// The Music section: bands, solo artists and DJs, a song chart, and shows.
import { esc, escLines, num, fmtDate } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, empty, link, player, wirePlayers, trackKey, ACTS, actOf, songChips, bigPlayer, MUSIC_ACTS, isMusic } from "../ui.js";

const countPlay = (owner, key) => {
  if (!owner?.band) return;
  owner.band.playsToday++;
  const s = owner.band.songs[Number(String(key).split(":")[1])];
  if (s) s.plays = (s.plays || 0) + 1;
  S.save();
};

export function musicPage(root, _p, query) {
  const type = MUSIC_ACTS.includes(query.get("t")) ? query.get("t") : "";
  const genre = query.get("g") || "";
  const q = (query.get("q") || "").trim().toLowerCase();
  const m = S.me();

  const all = S.users().filter(isMusic);
  const ofType = all.filter((u) => !type || actOf(u) === type);
  const genres = [...new Set(ofType.map((b) => b.band.genre).filter(Boolean))].sort();
  const acts = ofType.filter((b) => (!genre || b.band.genre === genre) && (!q || [b.name, b.handle, b.band.genre, b.city, b.headline].join(" ").toLowerCase().includes(q)));

  const href = (t, g) => `#/music${t || g ? "?" : ""}${t ? `t=${t}` : ""}${t && g ? "&" : ""}${g ? `g=${encodeURIComponent(g)}` : ""}`;
  const songs = acts.flatMap((a) => a.band.songs.map((s, i) => ({ s, i, a }))).filter((x) => !x.s.embed);
  const topSongs = songs.slice().sort((x, y) => (y.s.plays || 0) - (x.s.plays || 0)).slice(0, 10);
  const topActs = acts.slice().sort((a, b) => b.band.playsToday - a.band.playsToday);
  const fresh = acts.slice().sort((a, b) => b.joined - a.joined).slice(0, 4);
  const day = Math.floor(Date.now() / 864e5);
  const featured = acts.length ? acts[day % acts.length] : null;
  const shows = acts.flatMap((b) => b.band.shows.map((s) => ({ ...s, b }))).filter((s) => s.date > Date.now()).sort((a, b) => a.date - b.date).slice(0, 8);
  const what = type ? ACTS[type].many : "Bands, artists & DJs";

  const featuredBox = featured
    ? box(`★ Featured ${ACTS[actOf(featured)].one}`, `<div class="feat-act">
        <a href="${link(featured)}" class="feat-pic">${pic(featured, "xl", false)}</a>
        <div class="feat-info">
          <h3 class="feat-name"><a href="${link(featured)}">${esc(featured.name)}</a></h3>
          <p class="tiny"><span class="tag tag-band">${ACTS[actOf(featured)].tag}</span> ${esc(featured.band.genre)} · ${esc(featured.city)}${featured.region ? ", " + esc(featured.region) : ""} · <span class="tag tag-label">${esc(featured.band.label)}</span></p>
          <p class="feat-quote">“${esc(featured.headline)}”</p>
          <p class="tiny">${escLines(featured.aboutMe)}</p>
        </div>
      </div>
      ${bigPlayer(featured, "Now spinning")}
      <p><a class="btn" href="${link(featured)}">Go to ${esc(featured.name)}'s page</a></p>`, "music-feat")
    : "";

  root.innerHTML = `<div class="page music-hub">
    <section class="music-head">
      <div>
        <h1 class="page-title">thnx<em>4</em>add <span class="hl">Music</span></h1>
        <p class="lead">Find your next favorite band, artist or DJ. Hit play, then add a song to your page.</p>
        <p class="tiny">Every song in this demo is an original tune made by the site's own code.</p>
      </div>
      <form class="music-search" role="search"><input name="q" value="${esc(query.get("q") || "")}" placeholder="Search music…" aria-label="Search music"><button class="btn btn-small">Find</button></form>
    </section>
    <nav class="subtabs act-tabs" aria-label="Kind of music page">
      <a href="${href("", "")}" class="${!type ? "on" : ""}">All</a>
      ${Object.entries(ACTS).filter(([k]) => MUSIC_ACTS.includes(k)).map(([k, a]) => `<a href="${href(k, "")}" class="${type === k ? "on" : ""}">${a.many}</a>`).join("")}
    </nav>
    ${genres.length > 1 ? `<nav class="subtabs genre-tabs" aria-label="Genre"><a href="${href(type, "")}" class="${!genre ? "on" : ""}">Every genre</a>${genres.map((g) => `<a href="${href(type, g)}" class="${g === genre ? "on" : ""}">${esc(g)}</a>`).join("")}</nav>` : ""}
    ${q ? `<p class="tiny">Showing music matching “${esc(q)}” · <a href="${href(type, genre)}">clear</a></p>` : ""}
    <div class="cols-2 wide-left">
      <div>
        ${featuredBox || box("Nothing here yet", empty("No music pages match. Try another filter."))}
        ${box("Top Songs", topSongs.length ? `<ol class="song-chart">${topSongs.map(({ s, i, a }, n) => `<li><span class="rank">${n + 1}</span><div class="grow">${player(a, { seed: s.seed, name: s.name, by: a.name }, trackKey(a, i), ACTS[actOf(a)].tag, songChips(a, s))}</div></li>`).join("")}</ol>` : empty("No songs yet."))}
      </div>
      <div>
        ${box(`Top ${what} today`, topActs.length ? `<ol class="act-chart">${topActs.map((b, n) => `<li><span class="rank">${n + 1}</span>${pic(b, "sm")}<div class="grow">${nameLink(b)}<div class="tiny">${esc(b.band.genre)} · ${esc(b.city)}</div><div class="tiny"><b>${num(b.band.playsToday)}</b> plays today</div></div></li>`).join("")}</ol>` : empty("Nobody yet."))}
        ${box("New on Music", fresh.length ? `<div class="grid-people">${fresh.map((u) => personCard(u, `<div class="tiny">${esc(u.band.genre)}</div>`)).join("")}</div>` : empty("Nobody new."))}
        ${box("Upcoming shows", shows.length ? `<table class="shows">${shows.map((s) => `<tr><td class="show-date">${fmtDate(s.date)}</td><td>${nameLink(s.b)}<br><span class="tiny">${esc(s.venue)} · ${esc(s.city)}</span></td></tr>`).join("")}</table>` : empty("No shows."))}
        ${box("Make music?", m ? (m.kind === "band" ? `<p>Your music page is <a href="${link(m)}">live</a>. Add songs and shows on <a href="#/edit">Edit my page</a>.</p>` : `<p>Music pages are for bands, solo artists and DJs. Make a separate one with a new sign-up.</p><p><a class="btn btn-small" href="#/signup?kind=band">Make a music page</a></p>`) : `<p>Bands, solo artists and DJs get their own music page with songs, a chart spot and shows.</p><p><a class="btn btn-small" href="#/signup?kind=band">Make a music page</a></p>`)}
      </div>
    </div>
  </div>`;

  root.querySelector(".music-search").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = e.target.q.value.trim();
    location.hash = `/music?${type ? `t=${type}&` : ""}q=${encodeURIComponent(v)}`;
  });
  wirePlayers(root, countPlay);
}

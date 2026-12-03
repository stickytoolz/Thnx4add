// A person's or band's page, plus the full comment wall.
import { esc, escLines, ago, ageFrom, num, fmtDate, toast } from "../util.js";
import { STICKERS, sticker } from "../art.js";
import * as S from "../store.js";
import * as T from "../tunes.js";
import { applyTheme, cleanTheme } from "../themes.js";
import { applyCustomCode, sceneHtml } from "../customcode.js";
import { embedHtml, appleSongId } from "../musiclinks.js";
import { box, pic, nameLink, personCard, onNowBadge, player, wirePlayers, empty, link, trackKey, photoSrc, ACTS, actOf, songChips, bigPlayer } from "../ui.js";
import { render, go, pretendReply } from "../app.js";
import { GRAPHICS, glitterImg, glitterSrc } from "../glitter.js";
import { renderAboutCode, sparkleCursor, stopSparkles } from "../aboutcode.js";
import { videoCard, wireVideos } from "../videos.js";
import { chatWith } from "../chat.js";
import { badgesHtml, rating, rate } from "../drama.js";
import { importBox, runImport, dismissImport } from "../importold.js";

const viewed = new Set();

// While someone stays on a page, tell the database every 45 seconds (for the owner's "live viewers").
let pingTimer = 0;
function startLivePing(u) {
  clearInterval(pingTimer);
  const here = () => location.hash.replace(/^#\/u\//, "").split(/[/?]/)[0].toLowerCase() === u.handle.toLowerCase();
  pingTimer = setInterval(() => {
    if (!here()) return clearInterval(pingTimer);
    if (!document.hidden) S.viewPing(u.id);
  }, 45000);
}

// Apple Music page songs play as a 30-second preview in our own retro player.
const appleInfo = new Map(); // song id → { name, artist, preview, art, link } (or null)
function appleTrack(u) {
  const t = u.track;
  if (!t?.embed || t.service !== "apple") return null;
  if (t.preview) return { name: t.name, by: t.by, preview: t.preview, link: t.link };
  const id = appleSongId(t.link || t.embed);
  const info = appleInfo.get(id);
  if (info) return { name: info.name, by: info.artist, preview: info.preview, link: info.link || t.link };
  if (id && !appleInfo.has(id)) {
    appleInfo.set(id, null);
    S.appleSong(id).then((x) => {
      if (!x) return;
      appleInfo.set(id, x);
      const m = S.me();
      if (m && m.id === u.id && m.track?.embed === t.embed) {
        Object.assign(m.track, { name: x.name, by: x.artist, preview: x.preview, link: x.link || m.track.link });
        S.save();
      }
      if (location.hash.replace(/^#\/u\//, "").toLowerCase() === u.handle.toLowerCase()) render({ keepScroll: true });
    });
  }
  return null;
}
const appleChip = (link) => (link ? `<a class="p-chip" href="${esc(link)}" target="_blank" rel="noopener">Apple Music ↗</a>` : "");

const INTEREST_LABELS = [["general", "General"], ["music", "Music"], ["movies", "Movies"], ["tv", "TV"], ["books", "Books"], ["heroes", "Heroes"]];
const DETAIL_LABELS = [["relationship", "Relationship"], ["herefor", "Here to meet"], ["hometown", "Hometown"], ["zodiac", "Sign"], ["smoke", "Smoke"], ["drink", "Drink"], ["kids", "Kids"], ["education", "School"], ["occupation", "Job"]];

function themed(root, u) {
  root.classList.add("themed");
  document.body.classList.add("on-profile");
  applyTheme(root, u.theme);
}

/** The page's moving background and any pasted layout code, locked to this page only. */
function extras(root, u) {
  const t = cleanTheme(u.theme);
  const wrap = root.querySelector(".profile");
  wrap.dataset.owner = u.id;
  if (t.scene !== "none") wrap.insertAdjacentHTML("afterbegin", sceneHtml(t.scene));
  if (t.code) applyCustomCode(t.code, `.profile[data-owner="${u.id}"]`);
}

function basicsLine(u) {
  const bits = [];
  if (u.pronouns) bits.push(esc(u.pronouns));
  const a = ageFrom(u.birthday);
  if (a && u.kind === "person") bits.push(`${a} years old`);
  const place = [u.city, u.region].filter(Boolean).join(", ");
  if (place) bits.push(esc(place));
  return bits.join(" · ");
}

function addButton(m, u) {
  if (!m) return `<a class="btn" href="#/signup">+ Add</a>`;
  if (m.id === u.id) return `<a class="btn" href="#/edit">Edit my page</a>`;
  if (S.areFriends(m.id, u.id)) return `<button class="btn btn-done" data-act="unfriend" title="Click to remove">✓ Friends</button>`;
  if (S.pendingRequest(m.id, u.id)) return `<button class="btn btn-done" disabled>Add sent</button>`;
  if (S.pendingRequest(u.id, m.id)) return `<button class="btn" data-act="accept">Accept add</button>`;
  return `<button class="btn" data-act="add">+ Add</button>`;
}

function commentHtml(c, m, owner, compact = false) {
  const f = S.user(c.from);
  const canDelete = m && (m.id === owner.id || m.id === c.from);
  return `<li class="comment ${c.approved === false ? "pending" : ""}" data-id="${c.id}">
    <div class="c-who">${pic(f, "sm")}<div class="tiny">${nameLink(f)}</div></div>
    <div class="c-body"><div class="c-meta">${ago(c.ts)}${c.approved === false ? ' · <b>waiting for OK</b>' : ""}</div>
      ${c.graphic ? glitterImg(c.graphic) : ""}${c.sticker ? sticker(c.sticker) : ""}${c.text ? `<p>${escLines(c.text)}</p>` : ""}
      <div class="c-acts">${!compact && m && f && m.id !== f.id ? `<a href="${link(f)}">Comment back</a>` : ""}
      ${c.approved === false && m?.id === owner.id ? `<button class="link-btn" data-approve="${c.id}">Approve</button>` : ""}
      ${canDelete ? `<button class="link-btn" data-del="${c.id}">Delete</button>` : ""}</div></div></li>`;
}

function commentForm(u) {
  return `<form class="comment-form" id="cform">
    <textarea name="t" maxlength="1000" rows="3" placeholder="Leave ${esc(u.name)} a comment…" aria-label="Comment"></textarea>
    <div class="sticker-pick" role="group" aria-label="Add a sticker"><span class="tiny">Add a sticker:</span>
      ${STICKERS.map((s) => `<label><input type="radio" name="st" value="${s.id}">${sticker(s.id)}</label>`).join("")}
      <label><input type="radio" name="st" value="" checked><span class="tiny">none</span></label></div>
    <details class="gl-pick"><summary>✨ Add a glitter picture</summary><div class="gl-grid" role="group" aria-label="Glitter pictures">
      <label class="gl-none"><input type="radio" name="gr" value="" checked><span>no picture</span></label>
      ${GRAPHICS.map((g) => `<label><input type="radio" name="gr" value="${g.id}"><img src="${glitterSrc(g.id)}" alt="${esc(g.text)}" width="120" height="60" loading="lazy"></label>`).join("")}
    </div></details>
    <button class="btn">Post comment</button></form>`;
}

function wireComments(root, m, u) {
  root.querySelector("#cform")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    const st = e.target.st.value;
    const gr = e.target.gr?.value || "";
    if (!t && !st && !gr) return toast("Write something, or pick a sticker or glitter picture.");
    const c = S.addComment(u.id, m.id, t, st, gr);
    toast(c.approved === false ? `Sent! ${u.name} has to OK it first.` : "Comment posted!");
    render();
  });
  root.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Delete this comment?")) return;
    S.deleteComment(b.dataset.del);
    render();
  }));
  root.querySelectorAll("[data-approve]").forEach((b) => b.addEventListener("click", () => {
    const c = S.data().comments.find((x) => x.id === b.dataset.approve);
    if (c) c.approved = true;
    S.save();
    render();
  }));
}

export function profilePage(root, [handle]) {
  const u = S.byHandle(handle);
  if (!u) return (root.innerHTML = `<div class="page narrow">${box("Page not found", `<p>Nobody has the page address “${esc(handle)}” yet. <a href="#/browse">Browse people</a></p>`)}</div>`);
  const m = S.me();
  if (m && S.isBlocked(u.id, m.id)) return (root.innerHTML = `<div class="page narrow">${box("Not available", "<p>This page isn't available to you.</p>")}</div>`);
  let counted = Promise.resolve();
  const vkey = `${m?.id || "anon"}:${u.id}`;
  if (m?.id !== u.id && !viewed.has(vkey)) {
    viewed.add(vkey);
    counted = S.viewPage(u.id);
  }
  if (m?.id !== u.id) startLivePing(u);
  themed(root, u);
  const isMe = m?.id === u.id;
  const friend = m && S.areFriends(m.id, u.id);
  const locked = u.private && !isMe && !friend;
  const friends = S.friendsOf(u.id);
  const top = u.top.map(S.user).filter(Boolean).slice(0, u.topCount);
  const comments = S.commentsOn(u.id, { includeHidden: isMe });
  const shown = comments.slice(0, 10);
  const posts = S.data().posts.filter((p) => p.by === u.id).sort((a, b) => b.ts - a.ts);
  const pics = S.data().photos.filter((p) => p.by === u.id);
  const groups = S.data().groups.filter((g) => g.members.includes(u.id));
  const vids = (S.data().videos || []).filter((v) => v.by === u.id).sort((a, b) => b.ts - a.ts);
  const isFav = m?.favorites?.includes(u.id);
  const band = u.kind === "band" ? u.band : null;
  const actInfo = band ? ACTS[actOf(u)] : null;
  const h = encodeURIComponent(u.handle);

  const banner = `<section class="banner">
    <div class="banner-pic">${pic(u, "xl", false)}</div>
    <div class="banner-text">
      <h1 class="p-name">${esc(u.name)}${u.kind === "mascot" ? ' <span class="tag tag-mascot">mascot</span>' : ""}</h1>
      ${u.headline ? `<p class="p-headline">“${esc(u.headline)}”</p>` : ""}
      <p class="p-basics">${basicsLine(u)}${band ? ` · <span class="tag tag-band">${actInfo.tag}</span> ${esc(band.genre || "Music")} · <span class="tag tag-label">${esc(band.label)}</span>` : ""}</p>
      <p class="p-mood">${esc(u.moodFace)} Mood: <b>${esc(u.mood || "—")}</b> ${onNowBadge(u)}</p>
      ${badgesHtml(u.id)}
      ${m && !isMe && u.top.slice(0, u.topCount).includes(m.id) ? `<p class="you-in-top">💖 You're <b>#${u.top.indexOf(m.id) + 1}</b> in ${esc(u.name)}'s Top ${u.topCount}!</p>` : ""}
      ${u.status ? `<p class="p-status">💬 <b>${esc(u.status)}</b> <span class="tiny">${ago(u.statusTs)}</span></p>` : ""}
      <div class="hmu" aria-label="Hit me up">
        ${addButton(m, u)}
        ${!isMe ? `<a class="btn btn-alt" href="${m ? `#/mail?to=${h}` : "#/signin"}">✉ Message</a>` : ""}
        ${m && friend && !isMe && u.onNow && u.kind !== "band" ? `<button class="btn btn-alt" data-act="chat">💬 Chat</button>` : ""}
        ${m ? `<a class="btn btn-alt" href="#/mail?to=&share=${h}">📨 Send to a friend</a>` : ""}
        ${m && !isMe ? `<button class="btn btn-alt" data-act="fav">${isFav ? "★ Favorited" : "☆ Favorite"}</button>` : ""}
        <button class="btn btn-alt" data-act="share">⤴ Share</button>
        ${m && !isMe ? `<button class="btn btn-ghost" data-act="block">Block</button><button class="btn btn-ghost" data-act="report">Report</button>` : ""}
      </div>
    </div>
  </section>`;

  const pageTrackFrom = u.track?.from ? S.user(u.track.from) : null;
  const showbiz = band && ["comedian", "filmmaker"].includes(actOf(u));
  const tracks = showbiz
    ? `<section class="box band-player"><header class="box-head"><h2>${actInfo.songs}</h2><a class="tiny" href="#/videos?by=${h}">See all</a></header><div class="box-body">${vids.length ? `<div class="vid-grid">${vids.slice(0, 3).map((v) => videoCard(v, { withBy: false })).join("")}</div>` : empty("Nothing posted yet.")}
      ${band.jokes?.length ? `<h3>Jokes</h3><ul class="jokes">${band.jokes.map((j) => `<li>${esc(j)}</li>`).join("")}</ul>` : ""}</div></section>`
    : band
    ? `<section class="box band-player"><header class="box-head"><h2>${actInfo.songs}</h2></header><div class="box-body">${bigPlayer(u)}${band.songs.filter((s) => s.embed).map((s, i) => embedHtml(s, s.name || `Track ${i + 1}`)).join("")}</div></section>`
    : appleTrack(u) ? player(u, { ...appleTrack(u), seed: "" }, trackKey(u), "Page Track", appleChip(appleTrack(u).link))
    : u.track?.embed ? embedHtml(u.track, "Page Track") : u.track ? player(u, u.track, trackKey(u), "Page Track", pageTrackFrom ? songChips(pageTrackFrom, u.track) : "") : "";

  const side = `
    ${box("The Basics", `<table class="kv"><tr><th>Joined</th><td>${fmtDate(u.joined)}</td></tr><tr><th>Last seen</th><td>${u.onNow || isMe ? "Right now" : ago(u.lastLogin)}</td></tr><tr><th>Views (24 hrs)</th><td><span data-views24="${esc(u.id)}">…</span></td></tr><tr><th>Friends</th><td>${num(friends.length)}</td></tr></table>
      <div class="see-links"><a href="#/u/${h}/pics">Pics (${pics.length})</a><a href="#/u/${h}/blog">Blog (${posts.length})</a><a href="#/u/${h}/friends">Friends</a></div>`)}
    ${!locked && u.kind !== "band" ? box("Interests", `<table class="kv">${INTEREST_LABELS.filter(([k]) => u.interests[k]).map(([k, l]) => `<tr><th>${l}</th><td>${esc(u.interests[k])}</td></tr>`).join("") || `<tr><td>${empty("Nothing yet.")}</td></tr>`}</table>`) : ""}
    ${!locked && u.kind !== "band" ? box("Details", `<table class="kv">${DETAIL_LABELS.filter(([k]) => (Array.isArray(u.details[k]) ? u.details[k].length : u.details[k])).map(([k, l]) => `<tr><th>${l}</th><td>${esc(Array.isArray(u.details[k]) ? u.details[k].join(", ") : u.details[k])}</td></tr>`).join("") || `<tr><td>${empty("Nothing yet.")}</td></tr>`}</table>`) : ""}
    ${!locked && (u.schools.length || u.work.length) ? box("School & Work", `${u.schools.map((s) => `<p>🎓 <b>${esc(s.name)}</b> <span class="tiny">${esc(s.years || "")}</span></p>`).join("")}${u.work.map((w) => `<p>💼 <b>${esc(w.name)}</b> <span class="tiny">${esc(w.role || "")}</span></p>`).join("")}`) : ""}
    ${groups.length ? box("Groups", `<ul class="plain">${groups.map((g) => `<li><a href="#/group/${g.id}">${esc(g.name)}</a></li>`).join("")}</ul>`) : ""}
    ${!u.ratingOff && u.kind !== "mascot" ? (() => { const r = rating(u); const mine = r.mine(m); return box("Rate this page", `<div class="rate-score"><b>${r.count ? r.avg.toFixed(1) : "–"}</b><span>/10</span></div><p class="tiny">${r.count ? `from ${num(r.count)} ${r.count === 1 ? "person" : "people"}` : "No ratings yet."}</p>
      ${m && !isMe ? `<div class="rate-btns" role="group" aria-label="Rate ${esc(u.name)}'s page from 1 to 10">${Array.from({ length: 10 }, (_, i) => `<button class="${mine === i + 1 ? "on" : ""}" data-rate="${i + 1}">${i + 1}</button>`).join("")}</div>${mine ? `<p class="tiny">You gave it a ${mine}.</p>` : `<p class="tiny">How cool is this page?</p>`}` : !m ? `<p class="tiny"><a href="#/signin">Sign in</a> to rate.</p>` : ""}`); })() : ""}
    ${box("Page link", `<div class="addr-box">thnx4add.com/<b>${esc(u.handle)}</b></div>`)}`;

  const mainCol = locked
    ? box("This page is private", `<p>${esc(u.name)} only shows their full page to friends. Send an add to see more!</p>`)
    : `
    ${box(band ? actInfo.about : `About ${esc(u.name)}`, `${u.aboutMe ? `<div class="blurb about-code" data-code="aboutMe"></div>` : `<div class="blurb">${empty(isMe ? `Tell people about yourself on <a href="#/edit">Edit my page</a>.` : "Nothing here yet.")}</div>`}
      ${band ? `<h3>${actInfo.members}</h3><p>${escLines(band.members) || "—"}</p>` : `<h3>Looking to meet</h3>${u.wantToMeet ? `<div class="blurb about-code" data-code="wantToMeet"></div>` : `<div class="blurb">${empty("Anyone!")}</div>`}`}`)}
    ${box(`${esc(u.name)}'s Top ${u.topCount}`, top.length ? `<div class="grid-people top-grid">${top.map((f) => personCard(f)).join("")}</div>` : empty(isMe ? `<a href="#/top">Pick your Top ${u.topCount}</a>` : "No one picked yet."), "", `<span class="tiny">${esc(u.name)} has <a href="#/u/${h}/friends"><b>${num(friends.length)}</b> friends</a>${isMe ? ` · <a href="#/top">edit</a>` : ""}</span>`)}
    ${band ? box(actOf(u) === "filmmaker" ? "Screenings" : "Upcoming Shows", band.shows.length ? `<table class="shows">${band.shows.sort((a, b) => a.date - b.date).map((s) => `<tr><td class="show-date">${fmtDate(s.date)}</td><td><b>${esc(s.venue)}</b><br><span class="tiny">${esc(s.city)}</span></td></tr>`).join("")}</table>` : empty("No shows booked yet.")) : ""}
    ${posts[0] ? box("Latest blog post", `<a href="#/post/${posts[0].id}" class="blog-title">${esc(posts[0].title)}</a> <span class="tiny">${ago(posts[0].ts)}</span><p>${escLines(posts[0].body.slice(0, 220))}${posts[0].body.length > 220 ? "…" : ""}</p><a href="#/u/${h}/blog" class="tiny">See all posts</a>`) : ""}
    ${!showbiz && (vids.length || isMe) ? box("Videos", vids.length ? `<div class="vid-grid">${vids.slice(0, 2).map((v) => videoCard(v, { withBy: false })).join("")}</div>` : empty("No videos yet."), "", `<a class="tiny" href="#/videos?by=${h}">${isMe ? "Add / see all" : `See all (${vids.length})`}</a>`) : ""}
    ${pics.length ? box("Pics", `<div class="pic-strip">${pics.slice(0, 5).map((p) => `<a href="#/u/${h}/pics"><img src="${photoSrc(p)}" alt="${esc(p.caption)}" loading="lazy"></a>`).join("")}</div>`) : ""}
    ${box("Comment Wall", `
      <p class="tiny">Showing ${shown.length} of ${num(comments.length)} comments · <a href="#/u/${h}/comments">See all</a></p>
      ${m && (friend || isMe) && !isMe ? commentForm(u) : !m ? `<p class="tiny"><a href="#/signin">Sign in</a> to leave a comment.</p>` : !isMe ? `<p class="tiny">Add ${esc(u.name)} as a friend to leave a comment.</p>` : ""}
      <ul class="comments">${shown.map((c) => commentHtml(c, m, u)).join("") || `<li>${empty("No comments yet. Be the first!")}</li>`}</ul>`, "wall")}`;

  root.innerHTML = `<div class="profile">${isMe ? importBox() : ""}${banner}${tracks}<div class="p-grid"><div class="p-main">${mainCol}</div><aside class="p-side">${side}</aside></div></div>`;

  extras(root, u);
  root.querySelectorAll("[data-code]").forEach((el) => renderAboutCode(el, u[el.dataset.code]));
  const v24 = root.querySelector("[data-views24]");
  if (v24) counted.then(() => S.views24(u.id)).then((n) => { v24.textContent = n === null ? "—" : num(n); });
  wireVideos(root);
  if (u.sparkleCursor) sparkleCursor(root.querySelector(".profile"));
  wirePlayers(root, (owner, key) => {
    if (owner?.band) S.act("play", owner.id, { i: Number(String(key).split(":")[1]) || 0 });
  });
  autoPlay(u, m);
  wireComments(root, m, u);

  const act = (name, fn) => root.querySelector(`[data-act=${name}]`)?.addEventListener("click", fn);
  act("add", () => {
    const r = S.sendRequest(m.id, u.id);
    toast(r === "accepted" ? `You and ${u.name} are friends!` : "Add request sent!");
    if (r && r !== "accepted") pretendReply(m.id, u.id);
    render();
  });
  act("accept", () => {
    const r = S.pendingRequest(u.id, m.id);
    if (r) S.acceptRequest(r.id);
    toast("Thnx 4 the add! You're friends now.");
    render();
  });
  act("unfriend", () => {
    if (!confirm(`Remove ${u.name} from your friends?`)) return;
    S.unfriend(m.id, u.id);
    render();
  });
  act("fav", () => {
    m.favorites = isFav ? m.favorites.filter((x) => x !== u.id) : [...m.favorites, u.id];
    S.save();
    render();
  });
  act("share", () => {
    const url = `https://thnx4add.com/${u.handle}`;
    navigator.clipboard?.writeText(url).then(() => toast("Page link copied!"), () => toast(url));
  });
  act("block", () => {
    if (!confirm(`Block ${u.name}? They won't be able to see your page or message you.`)) return;
    S.block(u.id);
    toast(`${u.name} is blocked. You can undo this in Settings.`);
    go("/home");
  });
  act("chat", () => chatWith(u.id));
  act("import", async (e) => { e.target.disabled = true; e.target.textContent = "Bringing it over…"; await runImport(toast); render(); });
  act("noimport", () => { dismissImport(); render(); });
  root.querySelectorAll("[data-rate]").forEach((b) => b.addEventListener("click", () => {
    S.rate(u, Number(b.dataset.rate));
    toast(`You rated ${u.name}'s page a ${b.dataset.rate}!`);
    render();
  }));
  act("report", () => {
    const why = prompt(`What's wrong with ${u.name}'s page? (This goes to the thnx4add team, not to them.)`, "");
    if (why === null) return;
    const team = S.founder();
    if (!team || team.id === m.id) return toast("Thanks, noted.");
    S.add("mail", { id: `ml${Date.now().toString(36)}`, from: m.id, to: team.id, ts: Date.now(), subject: `REPORT: ${u.name} (@${u.handle})`, body: `Page: thnx4add.com/${u.handle}\n\nWhy: ${why.trim().slice(0, 1000) || "(no reason given)"}`, read: false, report: true });
    toast("Thanks. The thnx4add team will take a look.");
  });
}

/** The page's song starts by itself when you open a page (unless you turned that off in Settings). */
function autoPlay(u, m) {
  if (m?.autoplayOff) return;
  try {
    const first = u.band?.songs?.find((s) => !s.embed);
    if (u.band) {
      if (!first) return;
      const i = u.band.songs.indexOf(first);
      const key = trackKey(u, i);
      if (T.isPlaying(key)) return;
      const bp = document.querySelector(".player.bp");
      const pick = bp?.querySelector(`.bp-pick[data-i="${i}"]`);
      if (pick) return pick.click(); // goes through the big player so plays get counted
      T.play(key, T.makeTrack(first.seed));
    } else if (appleTrack(u)) {
      if (T.isPlaying(trackKey(u))) return;
      T.playUrl(trackKey(u), appleTrack(u).preview);
    } else if (u.track && !u.track.embed && !T.isPlaying(trackKey(u))) {
      u.track.file ? T.playFile(trackKey(u), u.track.file) : T.play(trackKey(u), T.makeTrack(u.track.seed));
    } else return;
    if (T.needsTap()) toast("🔊 Tap anywhere to hear " + (u.band ? u.name : `${u.name}'s song`));
  } catch { /* no sound, no problem */ }
}

export function commentsPage(root, [handle]) {
  const u = S.byHandle(handle);
  if (!u) return (root.innerHTML = `<div class="page narrow">${box("Page not found", "")}</div>`);
  const m = S.me();
  themed(root, u);
  const isMe = m?.id === u.id;
  const comments = S.commentsOn(u.id, { includeHidden: isMe });
  root.innerHTML = `<div class="profile narrow-profile">
    <p class="crumbs"><a href="${link(u)}">← Back to ${esc(u.name)}'s page</a></p>
    ${box(`All comments for ${esc(u.name)} (${num(comments.length)})`, `<ul class="comments">${comments.map((c) => commentHtml(c, m, u)).join("") || `<li>${empty("No comments yet.")}</li>`}</ul>`, "wall")}
  </div>`;
  extras(root, u);
  wireComments(root, m, u);
}

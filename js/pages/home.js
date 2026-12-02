// Your home dashboard after signing in.
import { esc, escLines, ago, num, toast, uid } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, needSignIn, empty, link, isMusic, photoSrc } from "../ui.js";
import { surveyQuestions } from "../drama.js";
import { render } from "../app.js";
import { topDrama, badgesHtml, topSpots } from "../drama.js";
import { importBox, runImport, dismissImport } from "../importold.js";
import { homeNotifBox, wireHome } from "../pushui.js";

let feedSize = 25;
let feedTab = "friends"; // "friends" or "everyone"
let feedFor = null; // whose feed the tab choice belongs to

/** Blasts anyone posted for everyone on the site, newest first. */
export function everyoneBlasts(m) {
  return S.data().blasts.filter((b) => b.audience === "everyone" && !(m && (S.isBlocked(m.id, b.from) || S.isBlocked(b.from, m.id)))).sort((a, b) => b.ts - a.ts);
}
export const audienceTag = (b) => (b.audience === "everyone" ? `<span class="tag tag-aud" title="Anyone on thnx4add can see this">🌎 Everyone</span>` : `<span class="tag tag-aud" title="Only friends can see this">👥 Friends</span>`);
export const audiencePicker = () => `<div class="aud-pick" role="radiogroup" aria-label="Who can see this Blast">
  <label><input type="radio" name="audience" value="friends" checked><span>👥 Friends only</span></label>
  <label><input type="radio" name="audience" value="everyone"><span>🌎 Everyone</span></label></div>`;

/** Everything new from you and your friends, newest first: Blasts, status updates, blogs, pics, new friends. */
function feedItems(m) {
  const d = S.data();
  const friendIds = new Set(d.friends[m.id] || []);
  const mine = (id) => id === m.id || friendIds.has(id);
  const quiet = (id) => { const u = S.user(id); return !u || u.kind === "mascot" || u.id === S.founder()?.id; };
  const blocked = (id) => S.isBlocked(m.id, id);
  const items = [];
  d.blasts.forEach((b) => { if (mine(b.from) && !blocked(b.from)) items.push({ kind: "blast", ts: b.ts, by: b.from, b }); });
  S.friendsOf(m.id).forEach((u) => { if (u.status && u.statusTs && !blocked(u.id)) items.push({ kind: "status", ts: u.statusTs, by: u.id }); });
  if (m.status && m.statusTs) items.push({ kind: "status", ts: m.statusTs, by: m.id });
  d.posts.forEach((p) => { if (mine(p.by) && !blocked(p.by)) items.push({ kind: "post", ts: p.ts, by: p.by, p }); });
  // pics: one item per person per day, showing up to 4
  const picGroups = new Map();
  d.photos.forEach((p) => {
    if (!mine(p.by) || blocked(p.by)) return;
    const k = p.by + ":" + new Date(p.ts).toDateString();
    const g = picGroups.get(k) || { kind: "pics", ts: 0, by: p.by, list: [] };
    g.list.push(p);
    g.ts = Math.max(g.ts, p.ts);
    picGroups.set(k, g);
  });
  items.push(...picGroups.values());
  d.friendships.forEach((f) => {
    if (quiet(f.a) || quiet(f.b)) return; // skip everyone's automatic Pat & Addie adds
    const who = friendIds.has(f.a) ? f.a : friendIds.has(f.b) ? f.b : f.a === m.id ? f.a : f.b === m.id ? f.b : null;
    if (!who || blocked(who)) return;
    items.push({ kind: "friends", ts: f.ts || 0, by: who, other: who === f.a ? f.b : f.a });
  });
  return items.filter((x) => x.ts).sort((a, b) => b.ts - a.ts);
}

function feedHtml(x, m) {
  const u = S.user(x.by);
  if (!u) return "";
  const head = (what) => `<div class="fd-head">${pic(u, "sm")}<div><div>${nameLink(u)} ${what}</div><div class="tiny">${ago(x.ts)}</div></div></div>`;
  if (x.kind === "blast") {
    const b = x.b;
    const orig = b.repostOf ? S.data().blasts.find((y) => y.id === b.repostOf) : null;
    const long = b.body.length > 600 || b.body.split("\n").length > 12;
    const survey = surveyQuestions(b.body);
    return `<li class="fd fd-blast">${head(`<span class="fd-what">posted a Blast${orig ? ` (repost from ${nameLink(S.user(orig.from))})` : ""}</span> ${audienceTag(b)}`)}
      <a href="#/blasts/${b.id}" class="fd-subj">${esc(b.subject || "(no subject)")}</a>
      <div class="fd-body ${long ? "clamp" : ""}">${escLines(b.body)}</div>
      ${long ? `<a class="tiny" href="#/blasts/${b.id}">Read the whole thing →</a>` : ""}
      <div class="fd-acts">
        ${survey ? `<a class="btn btn-tiny" href="#/blasts/${b.id}?take=1">📝 Take survey</a>` : ""}
        ${b.from !== m.id ? `<button class="btn btn-tiny btn-alt" data-repost="${b.id}">🔁 Repost</button><a class="btn btn-tiny btn-alt" href="#/mail?to=${encodeURIComponent(u.handle)}">✉ Reply</a>` : `<button class="link-btn tiny" data-delblast="${b.id}">Delete</button>`}
      </div></li>`;
  }
  if (x.kind === "status") return `<li class="fd fd-status">${head(`<span class="fd-what">is</span> <b class="fd-quote">${esc(u.status)}</b>`)}</li>`;
  if (x.kind === "post") return `<li class="fd">${head(`<span class="fd-what">wrote a blog post</span>`)}<a href="#/post/${x.p.id}" class="fd-subj">${esc(x.p.title)}</a><div class="fd-body clamp">${escLines(x.p.body.slice(0, 400))}</div></li>`;
  if (x.kind === "pics") return `<li class="fd">${head(`<span class="fd-what">added ${x.list.length === 1 ? "a pic" : `${x.list.length} pics`}</span>`)}<div class="fd-pics">${x.list.slice(0, 4).map((p) => `<a href="#/u/${encodeURIComponent(u.handle)}/pics?p=${p.id}"><img src="${photoSrc(p)}" alt="${esc(p.caption || "pic")}" loading="lazy"></a>`).join("")}</div></li>`;
  if (x.kind === "friends") { const o = S.user(x.other); return o ? `<li class="fd fd-status">${head(`<span class="fd-what">and</span> ${nameLink(o)} <span class="fd-what">are now friends 🤝</span>`)}</li>` : ""; }
  return "";
}

export function homePage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const d = S.data();
  const reqs = d.requests.filter((r) => r.to === m.id);
  const unread = d.mail.filter((x) => x.to === m.id && !x.read && !x.delTo).length;
  const myComments = S.commentsOn(m.id, { includeHidden: true });
  const pendingComments = myComments.filter((c) => c.approved === false).length;
  const friendIds = new Set((d.friends[m.id] || []));
  const fresh = S.users().filter((u) => u.id !== m.id && !friendIds.has(u.id) && u.kind !== "mascot").sort((a, b) => b.joined - a.joined).slice(0, 6);
  const today = new Date();
  const soon = S.friendsOf(m.id).filter((u) => {
    if (!u.birthday) return false;
    const b = new Date(u.birthday);
    const next = new Date(today.getFullYear(), b.getMonth(), b.getDate());
    if (next < new Date(today.getFullYear(), today.getMonth(), today.getDate())) next.setFullYear(today.getFullYear() + 1);
    return next - today < 14 * 864e5;
  });
  const myEvents = d.events.filter((e) => e.invited.includes(m.id) && !e.going.includes(m.id) && !e.maybe.includes(m.id));
  const acts = S.users().filter(isMusic);
  const featured = acts[new Date().getDate() % acts.length];

  if (feedFor !== m.id) { feedFor = m.id; feedTab = "friends"; feedSize = 25; }
  const feed = feedItems(m);
  const pub = everyoneBlasts(m);
  const drama = topDrama(m);
  const spots = topSpots(m.id);
  const alerts = [
    reqs.length && `<a href="#/requests">💌 ${reqs.length} new add request${reqs.length > 1 ? "s" : ""}!</a>`,
    unread && `<a href="#/mail">📬 ${unread} new message${unread > 1 ? "s" : ""}</a>`,
    pendingComments && `<a href="#/u/${encodeURIComponent(m.handle)}/comments">💬 ${pendingComments} comment${pendingComments > 1 ? "s" : ""} waiting for your OK</a>`,
    myEvents.length && `<a href="#/events">🎟️ ${myEvents.length} event invite${myEvents.length > 1 ? "s" : ""}</a>`,
    soon.length && `<span>🎂 Birthdays soon: ${soon.map((u) => nameLink(u)).join(", ")}</span>`,
  ].filter(Boolean);

  root.innerHTML = `<div class="page">
    <div class="home-grid">
      <aside class="home-side">
        <section class="box me-card">
          <div class="me-top">${pic(m, "lg")}<div><h1 class="hello">Hey, ${esc(m.name)}!</h1>
            <div class="tiny">${esc(m.moodFace)} Mood: ${esc(m.mood || "not set")}</div>
            <div class="views"><b>${num(m.views)}</b> page views</div></div></div>
          <div class="quick">
            <a href="${link(m)}">View my page</a><a href="#/edit">Edit my page</a><a href="#/layout">Change layout</a>
            <a href="#/top">Pick my Top ${m.topCount}</a><a href="#/u/${encodeURIComponent(m.handle)}/pics">Add pics</a>
            <a href="#/u/${encodeURIComponent(m.handle)}/blog">Write a blog post</a><a href="#/settings">Settings</a>
          </div>
        </section>
        ${homeNotifBox()}
        ${box("What's up?", `<form id="status" class="form inline">
            <input name="s" maxlength="140" placeholder="Set your status…" value="${esc(m.status)}" aria-label="Status">
            <button class="btn btn-small">Update</button></form>
            <p class="tiny">${m.status ? `Last updated ${ago(m.statusTs)}` : "Tell your friends what you're up to."}</p>`)}
        ${box("👀 Page views", `<div class="pv"><b>${num(m.views || 0)}</b><span>${(m.views || 0) === 1 ? "view" : "views"} of your page</span></div><p class="tiny">Counts each visit from someone else (not you).</p>`)}
        ${box("Your page link", `<div class="addr-box">thnx4add.com/<b>${esc(m.handle)}</b></div><button class="btn btn-small btn-alt" data-act="copy">Copy link</button>`)}
      </aside>
      <div class="home-main">
        ${importBox()}
        ${alerts.length ? `<section class="alerts">${alerts.map((a) => `<div class="alert">${a}</div>`).join("")}</section>` : ""}
        ${box("Top 7", `${badgesHtml(m.id, { you: true, max: 3 }) || `<p class="tiny">You're in <b>${spots.length}</b> people's Top friends.</p>`}
          ${drama.length ? `<ul class="drama">${drama.slice(0, 3).map((x) => `<li>${x.text} <span class="tiny">${ago(x.ts)}</span></li>`).join("")}</ul>` : `<p class="tiny">Nothing new yet… check back later 👀</p>`}
          ${spots.length ? `<p class="tiny">You're in: ${spots.slice(0, 7).map(({ u, spot }) => `${nameLink(u).replace(/ <span class="tag[^]*$/, "")} (#${spot})`).join(", ")}${spots.length > 7 ? ` and <b>${spots.length - 7}</b> more` : ""}</p>` : ""}`, "drama-box")}
        <section class="box composer"><header class="box-head"><h2>📣 Post a Blast</h2></header><div class="box-body">
          <form id="blastf" class="form">
            <textarea name="body" rows="2" maxlength="4000" placeholder="What's going on? Shows, news, “repost this”…" aria-label="Blast message"></textarea>
            <input name="subject" maxlength="80" placeholder="Subject (optional)" aria-label="Blast subject" data-altcaps="skip" hidden>
            ${audiencePicker()}
            <div class="composer-row"><a class="tiny" href="#/blasts?new=1">📝 Start a survey</a><button class="btn">Post</button></div>
          </form></div></section>
        <section class="box feed"><header class="box-head feed-tabs" role="tablist">
            <button role="tab" class="ftab ${feedTab === "friends" ? "on" : ""}" aria-selected="${feedTab === "friends"}" data-tab="friends">👥 Friends</button>
            <button role="tab" class="ftab ${feedTab === "everyone" ? "on" : ""}" aria-selected="${feedTab === "everyone"}" data-tab="everyone">🌎 Everyone</button>
          </header><div class="box-body">
          ${feedTab === "everyone" ? (pub.length ? `<p class="tiny">Blasts anyone on thnx4add shared with everyone.</p><ul class="feed-list">${pub.slice(0, feedSize).map((b) => feedHtml({ kind: "blast", ts: b.ts, by: b.from, b }, m)).join("")}</ul>${pub.length > feedSize ? `<p><button class="btn btn-small btn-alt" data-act="more">Show more</button></p>` : ""}` : empty("No public Blasts yet. Post one and pick 🌎 Everyone!"))
          : (feed.length ? `<ul class="feed-list">${feed.slice(0, feedSize).map((x) => feedHtml(x, m)).join("")}</ul>${feed.length > feedSize ? `<p><button class="btn btn-small btn-alt" data-act="more">Show more</button></p>` : ""}` : empty("Nothing here yet. Post a Blast, or add some friends from Fresh Faces below!"))}
        </div></section>
        <div class="cols-2">
          ${box("Fresh Faces", `<div class="grid-people small">${fresh.map((u) => personCard(u, `<button class="btn btn-tiny" data-add="${u.id}">+ Add</button>`)).join("")}</div>`)}
          ${featured ? box("Music Pick of the Day", `<div class="feat">${pic(featured, "lg")}<div>${nameLink(featured)}<p class="tiny">${esc(featured.band.genre)} · ${esc(featured.city)}</p><p>${escLines(featured.headline)}</p><a class="btn btn-small" href="${link(featured)}">Go listen</a></div></div>`) : ""}
        </div>
      </div>
    </div>
  </div>`;

  root.querySelector("[data-act=import]")?.addEventListener("click", async (e) => { e.target.disabled = true; e.target.textContent = "Bringing it over…"; await runImport(toast); render(); });
  wireHome(root);
  root.querySelector("[data-act=noimport]")?.addEventListener("click", () => { dismissImport(); render(); });
  const bf = root.querySelector("#blastf");
  bf.body.addEventListener("focus", () => { bf.subject.hidden = false; bf.body.rows = 4; });
  bf.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const body = f.body.value.trim();
    if (!body) return toast("Write something first.");
    const subject = (f.subject.value.trim() || body.split("\n")[0]).slice(0, 80);
    const audience = f.audience.value === "everyone" ? "everyone" : "friends";
    S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject, body: body.slice(0, 4000), audience });
    feedTab = audience;
    toast(audience === "everyone" ? "Blast posted for everyone! 🌎" : "Blast sent to all your friends!");
    render({ keepScroll: true });
  });
  root.querySelector("[data-act=more]")?.addEventListener("click", () => { feedSize += 25; render({ keepScroll: true }); });
  root.querySelectorAll("[data-tab]").forEach((t) => t.addEventListener("click", () => { feedTab = t.dataset.tab; feedSize = 25; render({ keepScroll: true }); }));
  root.querySelectorAll("[data-repost]").forEach((btn) => btn.addEventListener("click", () => {
    const b = S.data().blasts.find((y) => y.id === btn.dataset.repost);
    if (!b) return;
    S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject: b.subject.startsWith("RE: ") ? b.subject : "RE: " + b.subject, body: b.body, repostOf: b.repostOf || b.id });
    toast("Reposted to all your friends!");
    render({ keepScroll: true });
  }));
  root.querySelectorAll("[data-delblast]").forEach((btn) => btn.addEventListener("click", () => {
    if (!confirm("Delete this Blast?")) return;
    S.remove("blasts", btn.dataset.delblast);
    render({ keepScroll: true });
  }));
  root.querySelector("#status").addEventListener("submit", (e) => {
    e.preventDefault();
    m.status = e.target.s.value.trim().slice(0, 140);
    m.statusTs = Date.now();
    S.save();
    toast("Status updated!");
    render();
  });
  root.querySelector("[data-act=copy]").addEventListener("click", () => {
    navigator.clipboard?.writeText(`https://thnx4add.com/${m.handle}`).then(() => toast("Link copied!"), () => toast("Couldn't copy, but your link is shown above."));
  });
  root.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", async () => {
    const { pretendReply } = await import("../app.js");
    const r = S.sendRequest(m.id, b.dataset.add);
    b.disabled = true;
    b.textContent = r === "accepted" ? "Friends!" : "Sent";
    toast(r === "accepted" ? "You're friends now!" : "Add request sent!");
    if (r && r !== "accepted") pretendReply(m.id, b.dataset.add);
  }));
}

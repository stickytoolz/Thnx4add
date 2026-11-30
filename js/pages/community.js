// Videos, forums, classifieds, schools, comedy & film pages, games and invites.
import { esc, escLines, ago, num, fmtDate, toast, uid } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, needSignIn, empty, link } from "../ui.js";
import { render, go } from "../app.js";
import { videoCard, wireVideos, parseVideoLink } from "../videos.js";

// ---------- videos ----------
export function videosPage(root, _p, query) {
  const m = S.me();
  const by = query.get("by") ? S.byHandle(query.get("by")) : null;
  const sort = query.get("sort") === "new" ? "new" : "top";
  let list = (S.data().videos || []).filter((v) => !by || v.by === by.id);
  list = list.sort((a, b) => (sort === "new" ? b.ts - a.ts : (b.views || 0) - (a.views || 0)));
  const mine = by && m && by.id === m.id;
  root.innerHTML = `<div class="page">
    <h1 class="page-title">${by ? `${esc(by.name)}'s Videos` : "Videos"}</h1>
    ${by ? `<p class="crumbs"><a href="${link(by)}">← ${esc(by.name)}'s page</a> · <a href="#/videos">All videos</a></p>` : `<p class="lead">Music videos, skate edits, sketches and short films from people on thnx4add.</p>`}
    <div class="subtabs"><a href="#/videos?${by ? `by=${encodeURIComponent(by.handle)}&` : ""}sort=top" class="${sort === "top" ? "on" : ""}">Most watched</a><a href="#/videos?${by ? `by=${encodeURIComponent(by.handle)}&` : ""}sort=new" class="${sort === "new" ? "on" : ""}">Newest</a></div>
    <div class="cols-2 wide-left">
      ${box(`${num(list.length)} video${list.length === 1 ? "" : "s"}`, list.length ? `<div class="vid-grid">${list.map((v) => videoCard(v, { withBy: !by }) + (m && v.by === m.id ? `<button class="link-btn tiny" data-delvid="${v.id}">Remove</button>` : "")).join("")}</div>` : empty("No videos yet."))}
      <div>
        ${m ? box("Add a video", `<form class="form" id="vf">
          <label>YouTube link<input name="link" spellcheck="false" placeholder="https://www.youtube.com/watch?v=…" required></label>
          <label>Title<input name="title" maxlength="80" required></label>
          <p class="tiny">Only add videos you made or that are fine to share. The video plays in YouTube's own player.</p>
          <button class="btn">Add video</button></form>`) : box("Add a video", `<p><a href="#/signin">Sign in</a> to add your videos.</p>`)}
        ${box("Example videos", `<p class="tiny">The example videos here are little moving pictures made by the site, each with an original tune. Press play!</p>`)}
      </div>
    </div></div>`;
  wireVideos(root);
  root.querySelector("#vf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const r = parseVideoLink(f.link.value);
    if (r.error) return toast(r.error);
    S.data().videos = S.data().videos || [];
    S.add("videos", { id: uid("vd"), by: m.id, kind: "yt", embed: r.embed, title: f.title.value.trim().slice(0, 80), ts: Date.now(), views: 0 });
    toast("Video added!");
    go(`/videos?by=${encodeURIComponent(m.handle)}&sort=new`);
  });
  root.querySelectorAll("[data-delvid]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Remove this video?")) return;
    S.remove("videos", b.dataset.delvid);
    render();
  }));
  void mine;
}

// ---------- invite friends ----------
export function invitePage(root) {
  const m = S.me();
  const d = S.data();
  const sent = m ? (d.invites || []).filter((x) => x.by === m.id).sort((a, b) => b.ts - a.ts) : [];
  root.innerHTML = `<div class="page narrow">
    <h1 class="page-title">Invite your friends</h1>
    <p class="lead">thnx4add is better with your people on it. Send them an invite!</p>
    ${m ? box("Send invites", `<form class="form" id="inv">
      <label>Their email addresses <span class="hint">(up to 10, separated by commas)</span><textarea name="emails" rows="3" spellcheck="false" placeholder="friend@example.com, bestie@example.com"></textarea></label>
      <label>Add a note<textarea name="note" rows="3" maxlength="300">hey!! I made a page on thnx4add, come add me!! thnx4add.com/${esc(m.handle)}</textarea></label>
      <p class="tiny"><b>Coming soon:</b> invite emails aren't sent yet, and the addresses stay on this device.</p>
      <button class="btn">Send invites</button></form>`) : box("Send invites", `<p><a href="#/signin">Sign in</a> or <a href="#/signup">make a page</a> to invite friends.</p>`)}
    ${m ? box("Share your link instead", `<div class="addr-box">thnx4add.com/<b>${esc(m.handle)}</b></div><p class="tiny">Text it, post it, put it in your away message.</p><button class="btn btn-small btn-alt" data-act="copy">Copy my link</button>`) : ""}
    ${sent.length ? box(`Invites you sent (${sent.length})`, `<ul class="plain">${sent.map((x) => `<li>✉ ${esc(x.email)} <span class="tiny">${ago(x.ts)} · waiting</span></li>`).join("")}</ul>`) : ""}
  </div>`;
  root.querySelector("#inv")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const emails = [...new Set(e.target.emails.value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
    const good = emails.filter((x) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x)).slice(0, 10);
    if (!good.length) return toast("Add at least one email address.");
    d.invites = d.invites || [];
    good.forEach((email) => d.invites.push({ id: uid("iv"), by: m.id, email, ts: Date.now() }));
    S.save();
    toast(`${good.length} invite${good.length > 1 ? "s" : ""} saved! (emails go out once sharing is ready)`);
    render();
  });
  root.querySelector("[data-act=copy]")?.addEventListener("click", () => {
    navigator.clipboard?.writeText(`https://thnx4add.com/${m.handle}`).then(() => toast("Link copied!"), () => toast("Couldn't copy, but your link is shown above."));
  });
}

// ---------- forums ----------
const PRETEND_REPLIES = ["lol so true", "+1 to this", "wait I was literally just thinking about this", "ok but hear me out… yes", "bump!!", "this thread is the best thing on here", "agreed 100%", "hmm I kinda disagree but I respect it"];

export function forumsPage(root, [catId]) {
  const m = S.me();
  const f = S.data().forums || { cats: [], topics: [] };
  const cat = catId ? f.cats.find((c) => c.id === catId) : null;
  if (catId && !cat) return (root.innerHTML = `<div class="page narrow">${box("Forum not found", `<p><a href="#/forums">All forums</a></p>`)}</div>`);
  const last = (t) => t.posts[t.posts.length - 1];
  if (!cat) {
    root.innerHTML = `<div class="page">
      <h1 class="page-title">Forums</h1><p class="lead">Talk about anything with everyone on thnx4add.</p>
      ${box("Boards", `<table class="forum-table"><thead><tr><th>Board</th><th>Topics</th><th>Posts</th><th>Latest</th></tr></thead><tbody>${f.cats.map((c) => {
        const ts = f.topics.filter((t) => t.cat === c.id);
        const latest = ts.sort((a, b) => last(b).ts - last(a).ts)[0];
        return `<tr><td><a href="#/forums/${c.id}" class="g-name">${esc(c.name)}</a><div class="tiny">${esc(c.about)}</div></td><td>${ts.length}</td><td>${ts.reduce((n, t) => n + t.posts.length, 0)}</td><td>${latest ? `<a href="#/topic/${latest.id}">${esc(latest.title)}</a><div class="tiny">${ago(last(latest).ts)} by ${nameLink(S.user(last(latest).from))}</div>` : `<span class="tiny">—</span>`}</td></tr>`;
      }).join("")}</tbody></table>`)}
      <p class="tiny">Forum rules: be nice, no spam, no stolen stuff. Reports go to our safety team.</p>
    </div>`;
    return;
  }
  const topics = f.topics.filter((t) => t.cat === cat.id).sort((a, b) => last(b).ts - last(a).ts);
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="#/forums">← All forums</a></p>
    <h1 class="page-title">${esc(cat.name)}</h1><p class="lead">${esc(cat.about)}</p>
    <div class="cols-2 wide-left">
      ${box(`Topics (${topics.length})`, topics.length ? `<ul class="topic-list">${topics.map((t) => `<li>${pic(S.user(t.by), "xs")}<div class="grow"><a href="#/topic/${t.id}" class="g-name">${esc(t.title)}</a><div class="tiny">started by ${nameLink(S.user(t.by))} · ${t.posts.length - 1} repl${t.posts.length === 2 ? "y" : "ies"} · last post ${ago(last(t).ts)}</div></div></li>`).join("")}</ul>` : empty("No topics yet. Start one!"))}
      ${m ? box("Start a topic", `<form class="form" id="tf"><label>Title<input name="title" maxlength="100" required></label><label>What do you want to say?<textarea name="text" rows="5" maxlength="3000" required></textarea></label><button class="btn">Post topic</button></form>`) : box("Start a topic", `<p><a href="#/signin">Sign in</a> to post.</p>`)}
    </div></div>`;
  root.querySelector("#tf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const t = { id: uid("ft"), cat: cat.id, by: m.id, title: e.target.title.value.trim().slice(0, 100), ts: Date.now(), posts: [{ from: m.id, ts: Date.now(), text: e.target.text.value.trim().slice(0, 3000) }] };
    if (!t.title || !t.posts[0].text) return toast("Add a title and a message.");
    f.topics.push(t);
    S.save();
    pretendForumReply(t);
    go("/topic/" + t.id);
  });
}

function pretendForumReply(t) {
  if (Math.random() < 0.3) return;
  setTimeout(() => {
    const fakes = S.users().filter((u) => u.kind === "person" && !u.pw && u.id !== t.by);
    const who = fakes[Math.floor(Math.random() * fakes.length)];
    if (!who) return;
    t.posts.push({ from: who.id, ts: Date.now(), text: PRETEND_REPLIES[Math.floor(Math.random() * PRETEND_REPLIES.length)] });
    S.save();
    if (location.hash === "#/topic/" + t.id) { toast(`${who.name} replied!`); render(); }
  }, 4000);
}

export function topicPage(root, [id]) {
  const m = S.me();
  const f = S.data().forums || { cats: [], topics: [] };
  const t = f.topics.find((x) => x.id === id);
  if (!t) return (root.innerHTML = `<div class="page narrow">${box("Topic not found", `<p><a href="#/forums">All forums</a></p>`)}</div>`);
  const cat = f.cats.find((c) => c.id === t.cat);
  root.innerHTML = `<div class="page narrow">
    <p class="crumbs"><a href="#/forums">Forums</a> › <a href="#/forums/${cat?.id}">${esc(cat?.name || "")}</a></p>
    <h1 class="page-title">${esc(t.title)}</h1>
    <ul class="forum-posts">${t.posts.map((p, i) => { const u = S.user(p.from); return `<li class="box"><div class="fp-who">${pic(u, "sm")}<div class="tiny">${nameLink(u)}</div></div><div class="fp-body"><div class="tiny">${i === 0 ? "Started" : "Replied"} ${ago(p.ts)}</div><p>${escLines(p.text)}</p></div></li>`; }).join("")}</ul>
    ${m ? box("Reply", `<form class="form" id="rf"><textarea name="text" rows="4" maxlength="3000" required aria-label="Your reply"></textarea><button class="btn">Post reply</button></form>`) : `<p><a href="#/signin">Sign in</a> to reply.</p>`}
  </div>`;
  root.querySelector("#rf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = e.target.text.value.trim();
    if (!text) return;
    t.posts.push({ from: m.id, ts: Date.now(), text: text.slice(0, 3000) });
    S.save();
    pretendForumReply(t);
    render();
  });
}

// ---------- classifieds ----------
const CL_CATS = [["jobs", "Jobs"], ["rides", "Rides"], ["roommates", "Roommates"], ["band", "Band members wanted"], ["sale", "For sale"], ["free", "Free stuff"], ["lost", "Lost & found"]];

export function classifiedsPage(root, _p, query) {
  const m = S.me();
  const c = CL_CATS.some(([k]) => k === query.get("c")) ? query.get("c") : "";
  const all = (S.data().classifieds || []).slice().sort((a, b) => b.ts - a.ts);
  const list = all.filter((x) => !c || x.cat === c);
  const catName = (k) => CL_CATS.find(([x]) => x === k)?.[1] || k;
  root.innerHTML = `<div class="page">
    <h1 class="page-title">Classifieds</h1>
    <p class="lead">Jobs, rides, roommates, band members, stuff for sale. <span class="tiny">(The ads here now are made-up examples.)</span></p>
    <div class="subtabs"><a href="#/classifieds" class="${!c ? "on" : ""}">All</a>${CL_CATS.map(([k, l]) => `<a href="#/classifieds?c=${k}" class="${c === k ? "on" : ""}">${l}</a>`).join("")}</div>
    <div class="cols-2 wide-left">
      ${box(`${list.length} ad${list.length === 1 ? "" : "s"}`, list.length ? `<ul class="ad-list">${list.map((x) => { const u = S.user(x.by); return `<li><div class="ad-top"><b class="ad-title">${esc(x.title)}</b> <span class="tag">${esc(catName(x.cat))}</span></div><p>${escLines(x.body)}</p><div class="tiny">📍 ${esc(x.where || "")} · posted ${ago(x.ts)} by ${nameLink(u)}</div>
        <div class="btn-row">${m && u && m.id !== u.id ? `<a class="btn btn-tiny" href="#/mail?to=${encodeURIComponent(u.handle)}">Reply to ad</a>` : ""}${m && u && m.id === u.id ? `<button class="btn btn-tiny btn-ghost" data-delad="${x.id}">Take down</button>` : ""}</div></li>`; }).join("")}</ul>` : empty("No ads here yet."))}
      ${m ? box("Post an ad", `<form class="form" id="af">
        <label>Category<select name="cat">${CL_CATS.map(([k, l]) => `<option value="${k}" ${k === c ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Title<input name="title" maxlength="80" required></label>
        <label>Details<textarea name="body" rows="4" maxlength="1000" required></textarea></label>
        <label>Where<input name="where" maxlength="50" value="${esc([m.city, m.region].filter(Boolean).join(", "))}"></label>
        <p class="tiny">Never share your home address or money info in an ad. Meet in public places.</p>
        <button class="btn">Post ad</button></form>`) : box("Post an ad", `<p><a href="#/signin">Sign in</a> to post.</p>`)}
    </div></div>`;
  root.querySelector("#af")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.title.value.trim() || !f.body.value.trim()) return toast("Add a title and details.");
    S.data().classifieds = S.data().classifieds || [];
    S.add("classifieds", { id: uid("cl"), cat: f.cat.value, by: m.id, title: f.title.value.trim().slice(0, 80), body: f.body.value.trim().slice(0, 1000), where: f.where.value.trim().slice(0, 50), ts: Date.now() });
    toast("Ad posted!");
    go("/classifieds?c=" + f.cat.value);
  });
  root.querySelectorAll("[data-delad]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Take this ad down?")) return;
    S.remove("classifieds", b.dataset.delad);
    render();
  }));
}

// ---------- schools ----------
function schoolMap() {
  const map = new Map();
  S.users().forEach((u) => (u.schools || []).forEach((s) => {
    if (!s.name) return;
    const k = s.name.trim();
    if (!map.has(k)) map.set(k, []);
    map.get(k).push({ u, years: s.years || "" });
  }));
  return map;
}

export function schoolsPage(root, [name]) {
  const m = S.me();
  const map = schoolMap();
  if (!name) {
    const list = [...map.entries()].sort((a, b) => b[1].length - a[1].length);
    root.innerHTML = `<div class="page narrow">
      <h1 class="page-title">Schools</h1><p class="lead">Find classmates. Add your school on <a href="#/edit">Edit my page</a> (School & Work) to show up here.</p>
      ${box(`${list.length} schools`, list.length ? `<ul class="group-list">${list.map(([n, people]) => `<li><a class="g-name" href="#/school/${encodeURIComponent(n)}">🎓 ${esc(n)}</a><div class="tiny">${people.length} ${people.length === 1 ? "person" : "people"}</div></li>`).join("")}</ul>` : empty("No schools yet."))}
    </div>`;
    return;
  }
  const people = map.get(name) || [];
  const byYears = new Map();
  people.forEach((p) => { const k = p.years || "Years not listed"; if (!byYears.has(k)) byYears.set(k, []); byYears.get(k).push(p.u); });
  const inIt = m && (m.schools || []).some((s) => s.name === name);
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="#/schools">← All schools</a></p>
    <h1 class="page-title">🎓 ${esc(name)}</h1>
    <p>${m && !inIt ? `<button class="btn btn-small" data-act="join">I went here</button>` : inIt ? `<span class="tag">You went here</span>` : ""} <span class="tiny">${people.length} ${people.length === 1 ? "person" : "people"}</span></p>
    ${[...byYears.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([y, us]) => box(`Class of ${esc(y)}`, `<div class="grid-people">${us.map((u) => personCard(u)).join("")}</div>`)).join("") || box("Nobody yet", empty("Be the first!"))}
  </div>`;
  root.querySelector("[data-act=join]")?.addEventListener("click", () => {
    const years = prompt("What years were you there? (like 2015–2019)", "") ?? "";
    m.schools = [...(m.schools || []), { name, years: years.trim().slice(0, 20) }];
    S.save();
    toast("Added to your page!");
    render();
  });
}

// ---------- comedy & film ----------
function showbizHub(root, act, query) {
  const m = S.me();
  const acts = S.users().filter((u) => u.kind === "band" && u.band.act === act);
  const vids = (S.data().videos || []).filter((v) => acts.some((a) => a.id === v.by)).sort((a, b) => (b.views || 0) - (a.views || 0));
  const shows = acts.flatMap((b) => b.band.shows.map((s) => ({ ...s, b }))).filter((s) => s.date > Date.now()).sort((a, b) => a.date - b.date).slice(0, 6);
  const comedy = act === "comedian";
  const jokes = acts.flatMap((a) => (a.band.jokes || []).map((j) => ({ j, a })));
  const day = Math.floor(Date.now() / 864e5);
  const joke = jokes.length ? jokes[day % jokes.length] : null;
  root.innerHTML = `<div class="page">
    <section class="music-head ${comedy ? "comedy-head" : "film-head"}"><div>
      <h1 class="page-title">thnx<em>4</em>add <span class="hl">${comedy ? "Comedy" : "Film"}</span></h1>
      <p class="lead">${comedy ? "Stand-up, sketches and people who think they're funny (they are)." : "Short films, skate edits, music videos and tiny movies about big feelings."}</p>
    </div></section>
    <div class="cols-2 wide-left">
      <div>
        ${joke ? box("😂 Joke of the day", `<blockquote class="joke">“${esc(joke.j)}”</blockquote><p class="tiny">— ${nameLink(joke.a)}</p>`) : ""}
        ${box(comedy ? "Top sets & sketches" : "Top films & videos", vids.length ? `<div class="vid-grid">${vids.map((v) => videoCard(v)).join("")}</div>` : empty("Nothing posted yet."))}
      </div>
      <div>
        ${box(comedy ? "Comedians" : "Filmmakers", acts.length ? `<div class="grid-people">${acts.map((u) => personCard(u, `<div class="tiny">${esc(u.band.genre)} · ${esc(u.city)}</div>`)).join("")}</div>` : empty("Nobody yet."))}
        ${box(comedy ? "Upcoming shows" : "Screenings", shows.length ? `<table class="shows">${shows.map((s) => `<tr><td class="show-date">${fmtDate(s.date)}</td><td>${nameLink(s.b)}<br><span class="tiny">${esc(s.venue)} · ${esc(s.city)}</span></td></tr>`).join("") }</table>` : empty("Nothing booked."))}
        ${box(comedy ? "Funny?" : "Make films?", m?.kind === "band" ? `<p>Change your page type on <a href="#/edit">Edit my page</a>.</p>` : `<p>Get your own ${comedy ? "comedy" : "film"} page with videos, shows and fans.</p><a class="btn btn-small" href="#/signup?act=${act}">Make a ${comedy ? "comedy" : "film"} page</a>`)}
      </div>
    </div></div>`;
  wireVideos(root);
  void query;
}
export const comedyPage = (root, p, q) => showbizHub(root, "comedian", q);
export const filmPage = (root, p, q) => showbizHub(root, "filmmaker", q);

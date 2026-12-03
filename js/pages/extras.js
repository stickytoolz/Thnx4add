// Browse, Groups, Events, Pics and the About page.
import { esc, escLines, ago, ageFrom, num, fmtDate, fmtDateTime, toast, uid, shrinkImage } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, needSignIn, empty, link, player, wirePlayers, trackKey, photoSrc, onNowBadge, modReplyBtn, modBtn } from "../ui.js";
import { render, go } from "../app.js";
import { logoMark } from "../art.js";

// ---------- browse ----------
export function browsePage(root, _p, query) {
  const q = (query.get("q") || "").toLowerCase();
  const kind = query.get("kind") || "all";
  const on = query.get("on") === "1";
  const pics = query.get("pics") === "1";
  const place = (query.get("place") || "").toLowerCase();
  const min = Number(query.get("min") || 13), max = Number(query.get("max") || 99);
  const sort = query.get("sort") || "new";
  const m = S.me();
  let list = S.users().filter((u) => u.id !== m?.id && !(m && S.isBlocked(u.id, m.id)));
  if (q) list = list.filter((u) => [u.name, u.handle, u.headline, u.city, u.band?.genre, Object.values(u.interests || {}).join(" "), (u.schools || []).map((x) => x.name).join(" "), (u.work || []).map((x) => x.name).join(" "), u.details?.hometown].join(" ").toLowerCase().includes(q));
  if (kind !== "all") list = list.filter((u) => u.kind === kind);
  if (on) list = list.filter((u) => u.onNow);
  if (pics) list = list.filter((u) => S.data().photos.some((p) => p.by === u.id));
  if (place) list = list.filter((u) => `${u.city} ${u.region}`.toLowerCase().includes(place));
  list = list.filter((u) => { const a = ageFrom(u.birthday); return a === null || (a >= min && a <= max); });
  list.sort(sort === "seen" ? (a, b) => b.lastLogin - a.lastLogin : (a, b) => b.joined - a.joined);
  root.innerHTML = `<div class="page">
    <h1 class="page-title">Browse</h1>
    <div class="browse-grid">
      ${box("Filter", `<form class="form" id="bf">
        <label>Search<input name="q" value="${esc(q)}" placeholder="name, school, interest, city…"></label>
        <label>Show<select name="kind"><option value="all">Everyone</option><option value="person" ${kind === "person" ? "selected" : ""}>People</option><option value="band" ${kind === "band" ? "selected" : ""}>Music, comedy & film</option></select></label>
        <label>City or state<input name="place" value="${esc(place)}"></label>
        <div class="row2"><label>Age from<input type="number" name="min" min="13" max="99" value="${min}"></label><label>to<input type="number" name="max" min="13" max="99" value="${max}"></label></div>
        <label class="check"><input type="checkbox" name="on" value="1" ${on ? "checked" : ""}> On now</label>
        <label class="check"><input type="checkbox" name="pics" value="1" ${pics ? "checked" : ""}> Has pics</label>
        <label>Sort by<select name="sort"><option value="new">Newest</option><option value="seen" ${sort === "seen" ? "selected" : ""}>Last seen</option></select></label>
        <button class="btn">Show me</button></form>`)}
      ${box(`${list.length} found`, `<div class="grid-people">${list.map((u) => personCard(u, `<div class="tiny">${u.kind === "band" ? esc(u.band.genre) : [ageFrom(u.birthday), esc(u.city)].filter(Boolean).join(" · ")}</div><div class="tiny">${onNowBadge(u)}</div>`)).join("") || empty("Nobody matches. Try fewer filters.")}</div>`)}
    </div></div>`;
  root.querySelector("#bf").addEventListener("submit", (e) => {
    e.preventDefault();
    const params = new URLSearchParams(new FormData(e.target));
    go("/browse?" + params.toString());
  });
}

// ---------- groups ----------
export function groupsPage(root) {
  const m = S.me();
  const groups = S.data().groups;
  root.innerHTML = `<div class="page">
    <h1 class="page-title">Groups</h1>
    <div class="cols-2 wide-left">
      ${box("All groups", `<ul class="group-list">${groups.map((g) => `<li><a href="#/group/${g.id}" class="g-name">${esc(g.name)}</a> <span class="tag">${esc(g.cat)}</span><div class="tiny">${num(g.members.length)} members · ${esc(g.about)}</div></li>`).join("")}</ul>`)}
      ${m ? box("Start a group", `<form class="form" id="gf"><label>Name<input name="name" maxlength="50" required></label><label>Category<select name="cat">${["Just For Fun", "Music", "Art & Design", "Food", "Sports", "School", "Gaming", "Local"].map((c) => `<option>${c}</option>`).join("")}</select></label><label>What's it about?<textarea name="about" rows="3" maxlength="300"></textarea></label><button class="btn">Start group</button></form>`) : box("Start a group", `<p><a href="#/signin">Sign in</a> to start one.</p>`)}
    </div></div>`;
  root.querySelector("#gf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const g = S.add("groups", { id: uid("gr"), name: f.name.value.trim().slice(0, 50), cat: f.cat.value, about: f.about.value.trim().slice(0, 300), members: [m.id], posts: [], by: m.id });
    toast("Group started!");
    go("/group/" + g.id);
  });
}

export function groupPage(root, [id]) {
  const g = S.find("groups", id);
  if (!g) return (root.innerHTML = `<div class="page narrow">${box("Group not found", "")}</div>`);
  const m = S.me();
  const member = m && g.members.includes(m.id);
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="#/groups">← All groups</a></p>
    <h1 class="page-title">${esc(g.name)}</h1><p class="lead">${escLines(g.about)} <span class="tag">${esc(g.cat)}</span> ${modBtn(g.id, g.by)}</p>
    <p>${m ? `<button class="btn ${member ? "btn-done" : ""}" data-act="join">${member ? "✓ Member (leave)" : "Join group"}</button>` : `<a class="btn" href="#/signin">Sign in to join</a>`}</p>
    <div class="cols-2 wide-left">
      ${box("Board", `${member ? `<form class="form" id="gp"><textarea name="t" rows="3" maxlength="1000" placeholder="Post to the group…" aria-label="Post"></textarea><button class="btn btn-small">Post</button></form>` : ""}
        <ul class="comments">${g.posts.map((p, i) => [p, i]).sort((a, b) => b[0].ts - a[0].ts).map(([p, i]) => { const f = S.user(p.from); return `<li class="comment"><div class="c-who">${pic(f, "sm")}<div class="tiny">${nameLink(f)}</div></div><div class="c-body"><div class="c-meta">${ago(p.ts)} ${modReplyBtn(g.id, "posts", i, p.from)}</div><p>${escLines(p.text)}</p></div></li>`; }).join("") || `<li>${empty("No posts yet.")}</li>`}</ul>`)}
      ${box(`Members (${g.members.length})`, `<div class="grid-people small">${g.members.map(S.user).filter(Boolean).map((u) => personCard(u)).join("")}</div>`)}
    </div></div>`;
  root.querySelector("[data-act=join]")?.addEventListener("click", async () => {
    await S.act("join", g.id);
    render();
  });
  root.querySelector("#gp")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    if (!t) return;
    await S.act("reply", g.id, { text: t.slice(0, 1000) });
    render();
  });
}

// ---------- events ----------
export function eventsPage(root) {
  const m = S.me();
  const evs = S.data().events.slice().sort((a, b) => a.when - b.when);
  root.innerHTML = `<div class="page">
    <h1 class="page-title">Events</h1>
    <div class="cols-2 wide-left">
      ${box("Coming up", `<ul class="event-list">${evs.map((e) => `<li><div class="ev-date"><b>${new Date(e.when).getDate()}</b>${new Date(e.when).toLocaleString(undefined, { month: "short" })}</div><div class="grow"><a href="#/event/${e.id}" class="g-name">${esc(e.title)}</a><div class="tiny">${esc(e.where)} · by ${nameLink(S.user(e.by))} · ${e.going.length} going${m && e.invited.includes(m.id) ? ' · <b>you\'re invited!</b>' : ""}</div></div></li>`).join("") || empty("Nothing planned.")}</ul>`)}
      ${m ? box("Plan an event", `<form class="form" id="ef"><label>What<input name="title" maxlength="80" required></label><label>When<input type="datetime-local" name="when" required></label><label>Where<input name="where" maxlength="80" required></label><label>Details<textarea name="about" rows="3" maxlength="600"></textarea></label><button class="btn">Create event</button></form>`) : box("Plan an event", `<p><a href="#/signin">Sign in</a> to plan one.</p>`)}
    </div></div>`;
  root.querySelector("#ef")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    const when = Date.parse(f.when.value);
    if (!when) return toast("Pick a date and time.");
    const ev = S.add("events", { id: uid("ev"), by: m.id, title: f.title.value.trim().slice(0, 80), when, where: f.where.value.trim().slice(0, 80), about: f.about.value.trim().slice(0, 600), going: [m.id], maybe: [], invited: [] });
    toast("Event created! Invite your friends.");
    go("/event/" + ev.id);
  });
}

export function eventPage(root, [id]) {
  const ev = S.find("events", id);
  if (!ev) return (root.innerHTML = `<div class="page narrow">${box("Event not found", "")}</div>`);
  const m = S.me();
  const mine = m?.id === ev.by;
  const rsvp = !m ? "" : ev.going.includes(m.id) ? "going" : ev.maybe.includes(m.id) ? "maybe" : "";
  const invitable = m ? S.friendsOf(m.id).filter((f) => !ev.invited.includes(f.id) && !ev.going.includes(f.id) && f.kind !== "mascot") : [];
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="#/events">← All events</a></p>
    <h1 class="page-title">${esc(ev.title)}</h1>${modBtn(ev.id, ev.by)}
    <p class="lead">📅 ${fmtDateTime(ev.when)} · 📍 ${esc(ev.where)} · hosted by ${nameLink(S.user(ev.by))}</p>
    <p>${escLines(ev.about)}</p>
    ${m ? `<div class="btn-row rsvp"><button class="btn ${rsvp === "going" ? "btn-done" : ""}" data-rsvp="going">I'm going</button><button class="btn btn-alt ${rsvp === "maybe" ? "btn-done" : ""}" data-rsvp="maybe">Maybe</button><button class="btn btn-ghost" data-rsvp="">Can't go</button></div>` : ""}
    <div class="cols-2">
      ${box(`Going (${ev.going.length})`, `<div class="grid-people small">${ev.going.map(S.user).filter(Boolean).map((u) => personCard(u)).join("") || empty("Nobody yet.")}</div>${ev.maybe.length ? `<h3>Maybe (${ev.maybe.length})</h3><div class="grid-people small">${ev.maybe.map(S.user).filter(Boolean).map((u) => personCard(u)).join("")}</div>` : ""}`)}
      ${mine || rsvp === "going" ? box("Invite friends", invitable.length ? `<form id="inv" class="form"><div class="invite-list">${invitable.map((f) => `<label class="check">${pic(f, "xs", false)}<input type="checkbox" name="f" value="${f.id}"> ${esc(f.name)}</label>`).join("")}</div><button class="btn btn-small">Send invites</button></form>` : empty("Everyone's invited!")) : ""}
    </div></div>`;
  root.querySelectorAll("[data-rsvp]").forEach((b) => b.addEventListener("click", async () => {
    await S.act("rsvp", ev.id, { status: b.dataset.rsvp || "none" });
    render();
  }));
  root.querySelector("#inv")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const picked = [...e.target.querySelectorAll("input[name=f]:checked")].map((x) => x.value);
    if (!picked.length) return toast("Pick some friends first.");
    await S.act("invite", ev.id, { ids: picked });
    toast(`Invited ${picked.length} friend${picked.length > 1 ? "s" : ""}!`);
    render();
  });
}

// ---------- pics ----------
export function picsPage(root, [handle], query) {
  const u = S.byHandle(handle);
  if (!u) return (root.innerHTML = `<div class="page narrow">${box("Page not found", "")}</div>`);
  const m = S.me();
  const isMe = m?.id === u.id;
  const all = S.data().photos.filter((p) => p.by === u.id).sort((a, b) => b.ts - a.ts);
  const albums = [...new Set(all.map((p) => p.album))];
  const album = query.get("a") || "";
  const shown = all.filter((p) => !album || p.album === album);
  const open = query.get("p") ? all.find((p) => p.id === query.get("p")) : null;
  const h = encodeURIComponent(u.handle);
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="${link(u)}">← ${esc(u.name)}'s page</a></p>
    <h1 class="page-title">${esc(u.name)}'s Pics</h1>
    <div class="subtabs"><a href="#/u/${h}/pics" class="${!album ? "on" : ""}">All (${all.length})</a>${albums.map((a) => `<a href="#/u/${h}/pics?a=${encodeURIComponent(a)}" class="${a === album ? "on" : ""}">${esc(a)}</a>`).join("")}</div>
    ${isMe ? box("Add a pic", `<form class="form inline wrap" id="up"><label class="btn btn-alt file-btn">Choose pic<input type="file" name="f" accept="image/*" hidden></label><input name="cap" maxlength="80" placeholder="Caption" aria-label="Caption"><input name="album" maxlength="30" placeholder="Album (e.g. Summer)" aria-label="Album" list="albums"><datalist id="albums">${albums.map((a) => `<option value="${esc(a)}">`).join("")}</datalist><button class="btn">Upload</button></form><p class="tiny">Only upload pics you took or have permission to share.</p>`) : ""}
    ${open ? box(esc(open.caption || "Pic"), `<div class="pic-view"><img src="${photoSrc(open)}" alt="${esc(open.caption)}"><div>
      <p class="tiny">${esc(open.album)} · ${ago(open.ts)}</p>
      ${isMe ? `<div class="btn-row"><button class="btn btn-small btn-alt" data-act="default">Make this my main pic</button><button class="btn btn-small btn-ghost" data-act="delpic">Delete</button></div>` : modBtn(open.id, open.by)}
      <ul class="comments">${open.comments.map((c, i) => { const f = S.user(c.from); return `<li class="comment"><div class="c-who">${pic(f, "xs")}</div><div class="c-body"><div class="c-meta">${nameLink(f)} · ${ago(c.ts)} ${modReplyBtn(open.id, "comments", i, c.from)}</div><p>${escLines(c.text)}</p></div></li>`; }).join("")}</ul>
      ${m ? `<form class="form inline" id="pc"><input name="t" maxlength="300" placeholder="Comment on this pic…" aria-label="Comment"><button class="btn btn-small">Post</button></form>` : ""}
      </div></div>`) : ""}
    <div class="pic-grid">${shown.map((p) => `<a href="#/u/${h}/pics?${album ? `a=${encodeURIComponent(album)}&` : ""}p=${p.id}" class="pic-tile ${open?.id === p.id ? "on" : ""}"><img src="${photoSrc(p)}" alt="${esc(p.caption)}" loading="lazy"><span>${esc(p.caption)}</span>${p.comments.length ? `<b class="count">${p.comments.length}</b>` : ""}</a>`).join("") || empty("No pics yet.")}</div>
  </div>`;
  root.querySelector("#up")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const btn = f.querySelector("button.btn");
      btn.disabled = true;
      btn.textContent = "Uploading…";
      const src = await S.uploadImage(await shrinkImage(f.f.files[0], 1000), "pics");
      S.add("photos", { id: uid("ph"), by: m.id, album: f.album.value.trim().slice(0, 30) || "Random Pics", src, caption: f.cap.value.trim().slice(0, 80), ts: Date.now(), comments: [] });
      toast("Pic added!");
      render();
    } catch (err) { toast(err.message || "Couldn't add that pic. Try again."); render(); }
  });
  root.querySelector("[data-act=default]")?.addEventListener("click", async () => {
    const src = photoSrc(open);
    if (src.startsWith("data:image/svg")) {
      // turn our drawn picture into a regular image so it can be a main pic
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = 300; c.height = 300;
        const ctx = c.getContext("2d");
        const s = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 300, 300);
        m.avatar = c.toDataURL("image/jpeg", 0.85);
        S.save();
        toast("Main pic updated!");
      };
      img.width = 400; img.height = 300;
      img.src = src;
    } else {
      m.avatar = src;
      S.save();
      toast("Main pic updated!");
    }
  });
  root.querySelector("[data-act=delpic]")?.addEventListener("click", () => {
    if (!confirm("Delete this pic?")) return;
    S.remove("photos", open.id);
    go(`/u/${h}/pics`);
  });
  root.querySelector("#pc")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    if (!t) return;
    await S.act("reply", open.id, { text: t.slice(0, 300) });
    render();
  });
}

// ---------- about ----------
export function aboutPage(root) {
  root.innerHTML = `<div class="page narrow">
    <div class="about-head">${logoMark(64)}<h1 class="page-title">About Thnx4Add</h1></div>
    ${box("What is this?", `<p>Thnx4Add is a place to make a page that's all you: your own layout, your own song, your Top friends, and a wall your friends can sign. It's a love letter to the early days of social pages, built new from scratch.</p><p>thnx4add is brand new and growing. Found a bug or have an idea? <a href="#/u/pat">Message Pat</a>, who made the site.</p>`)}
    ${box("Made fresh, not copied", `<ul class="plain checks">
      <li>Our own name, logo, colors and page design.</li>
      <li>Our own words for things: Blasts, Props, Fresh Faces, Page Track, Layout codes.</li>
      <li>The built-in tunes are original songs made by the site's code.</li>
      <li>The drawn avatars, glitter pictures and stickers are made by the site's code.</li>
      <li>Addie, our mascot, is a made-up character, not a real person.</li>
    </ul>`)}
    ${box("Safety", `<ul class="plain checks">
      <li>Custom layout code is cleaned: it can change how your page looks, but it can't run scripts or cover the site's buttons.</li>
      <li>Private pages, comment approval, blocking and reporting are built in.</li>
      <li>You must be 13 or older to make a page.</li>
      <li>Only upload pics you took or have permission to use. Songs come from official players (Spotify, Apple Music, YouTube, SoundCloud, Bandcamp) or our own tunes.</li>
    </ul>`)}
  </div>`;
}

// ---------- rules & privacy (plain-language drafts; have a lawyer review before growing) ----------
export function termsPage(root) {
  root.innerHTML = `<div class="page narrow">
    <h1 class="page-title">The Rules</h1>
    ${box("The short version", `<ul class="plain checks">
      <li>You must be <b>13 or older</b> to make a page.</li>
      <li><b>Be nice.</b> No bullying, threats, hate, or harassment.</li>
      <li><b>Be you.</b> Don't pretend to be someone else.</li>
      <li><b>Keep it legal and safe.</b> No nudity, no sexual content involving anyone under 18 (ever), no violence, no illegal stuff, no spam or scams.</li>
      <li><b>Only post what's yours.</b> Pics you took or have permission to share. Don't post other people's private info.</li>
      <li>Things you post can be seen by other people. Think before you post.</li>
    </ul>`)}
    ${box("What happens if someone breaks the rules", `<p>We can remove posts and pages that break the rules, and we may close accounts. Use <b>Report</b> on any page, and <b>Block</b> to stop someone from contacting you.</p>`)}
    ${box("Your stuff", `<p>You own what you post. By posting, you let thnx4add show it on the site so your friends can see it. You can delete your posts, or your whole page, any time in Settings.</p>`)}
    ${box("Copyright", `<p>If something on thnx4add uses your work without permission, <a href="#/u/pat">message Pat</a> with a link to it and we'll take it down.</p>`)}
    <p class="tiny">thnx4add is a new site and these rules may change as it grows. This is a plain-language summary, not legal advice.</p>
  </div>`;
}

export function privacyPage(root) {
  root.innerHTML = `<div class="page narrow">
    <h1 class="page-title">Privacy</h1>
    ${box("What we keep", `<ul class="plain checks">
      <li><b>Your email and password</b>, only for signing in. Your email is never shown on your page. Passwords are stored scrambled, so not even we can read them.</li>
      <li><b>Your page:</b> what you write, your pics, your layout, your friends, comments, blasts, blogs and so on.</li>
      <li><b>Mail and chats</b> are only visible to you and the person you're talking to.</li>
    </ul>`)}
    ${box("Who can see what", `<ul class="plain checks">
      <li>Pages, comments, blasts and blogs are public unless you make your page <b>private</b> in Settings.</li>
      <li>Your birthday is used to show your age and check you're 13 or older.</li>
    </ul>`)}
    ${box("What we don't do", `<ul class="plain checks">
      <li>No ads tracking you around the internet. We don't sell your info.</li>
      <li>Songs and videos play through their own services (Spotify, Apple Music, YouTube, SoundCloud, Bandcamp); those players follow their own privacy rules.</li>
    </ul>`)}
    ${box("Your choices", `<p>Change or delete anything you've posted. Delete your whole page in <a href="#/settings">Settings</a>, which removes everything you made.</p>`)}
    <p class="tiny">Data is stored with our database provider, Supabase. This is a plain-language summary, not legal advice.</p>
  </div>`;
}

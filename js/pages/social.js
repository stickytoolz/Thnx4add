// Friends, add requests, mail, blasts (messages to all your friends) and blogs.
import { esc, escLines, ago, num, fmtDateTime, toast, uid } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, needSignIn, empty, link } from "../ui.js";
import { render, go } from "../app.js";

// ---------- friends ----------
export function friendsPage(root, [handle], query) {
  const u = S.byHandle(handle);
  if (!u) return (root.innerHTML = `<div class="page narrow">${box("Page not found", "")}</div>`);
  const q = (query.get("q") || "").toLowerCase();
  const all = S.friendsOf(u.id).filter((f) => !q || f.name.toLowerCase().includes(q) || f.handle.includes(q));
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="${link(u)}">← ${esc(u.name)}'s page</a></p>
    ${box(`${esc(u.name)}'s friends (${num(S.friendsOf(u.id).length)})`, `
      <form class="form inline" id="ff"><input name="q" value="${esc(q)}" placeholder="Find a friend…" aria-label="Find a friend"><button class="btn btn-small">Find</button></form>
      <div class="grid-people">${all.map((f) => personCard(f, `<div class="tiny">${esc(f.city || "")}</div>`)).join("") || empty("No friends match.")}</div>`)}
  </div>`;
  root.querySelector("#ff").addEventListener("submit", (e) => {
    e.preventDefault();
    go(`/u/${encodeURIComponent(u.handle)}/friends?q=${encodeURIComponent(e.target.q.value.trim())}`);
  });
}

export function requestsPage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const d = S.data();
  const incoming = d.requests.filter((r) => r.to === m.id).sort((a, b) => b.ts - a.ts);
  const outgoing = d.requests.filter((r) => r.from === m.id);
  root.innerHTML = `<div class="page narrow">
    ${box(`Add requests (${incoming.length})`, incoming.length ? `<ul class="req-list">${incoming.map((r) => { const f = S.user(r.from); return `<li>${pic(f, "md")}<div class="grow">${nameLink(f)}<div class="tiny">${esc(f?.city || "")} · ${ago(r.ts)}</div>${r.note ? `<p>“${esc(r.note)}”</p>` : ""}</div>
      <div class="btn-col"><button class="btn btn-small" data-yes="${r.id}">Accept</button><button class="btn btn-small btn-ghost" data-no="${r.id}">Not now</button></div></li>`; }).join("")}</ul>` : empty("No new add requests. Go say hi to someone on <a href='#/browse'>Browse</a>!"))}
    ${outgoing.length ? box("Adds you sent", `<ul class="plain">${outgoing.map((r) => `<li>${pic(S.user(r.to), "xs")} ${nameLink(S.user(r.to))} <span class="tiny">${ago(r.ts)}</span> <button class="link-btn" data-cancel="${r.id}">Cancel</button></li>`).join("")}</ul>`) : ""}
  </div>`;
  root.querySelectorAll("[data-yes]").forEach((b) => b.addEventListener("click", () => {
    const r = d.requests.find((x) => x.id === b.dataset.yes);
    S.acceptRequest(b.dataset.yes);
    if (r) S.addComment(r.from, m.id, "thnx 4 the add!!", "thnx");
    toast("Thnx 4 the add! You're friends now (and we left them a thank-you comment).");
    render();
  }));
  root.querySelectorAll("[data-no]").forEach((b) => b.addEventListener("click", () => { S.denyRequest(b.dataset.no); render(); }));
  root.querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", () => { S.denyRequest(b.dataset.cancel); render(); }));
}

// ---------- mail ----------
export function mailPage(root, [id], query) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const d = S.data();
  const folder = query.get("f") || "inbox";
  const toHandle = query.get("to");
  const tabs = `<div class="subtabs"><a href="#/mail" class="${folder === "inbox" && !id && !toHandle ? "on" : ""}">Inbox</a><a href="#/mail?f=sent" class="${folder === "sent" ? "on" : ""}">Sent</a><a href="#/mail?to=" class="${toHandle !== null ? "on" : ""}">Write</a></div>`;

  if (id) {
    const msg = d.mail.find((x) => x.id === id && (x.to === m.id || x.from === m.id));
    if (!msg) return (root.innerHTML = `<div class="page narrow">${tabs}${box("Not found", "")}</div>`);
    if (msg.to === m.id && !msg.read) { msg.read = true; S.save(); }
    const other = S.user(msg.to === m.id ? msg.from : msg.to);
    root.innerHTML = `<div class="page narrow">${tabs}${box(esc(msg.subject || "(no subject)"), `
      <div class="msg-head">${pic(S.user(msg.from), "sm")}<div>From ${nameLink(S.user(msg.from))} to ${nameLink(S.user(msg.to))}<div class="tiny">${fmtDateTime(msg.ts)}</div></div></div>
      <div class="msg-body">${escLines(msg.body)}</div>
      <div class="btn-row">${other && other.id !== m.id ? `<a class="btn btn-small" href="#/mail?to=${encodeURIComponent(other.handle)}&re=${msg.id}">Reply</a>` : ""}<button class="btn btn-small btn-ghost" data-act="del">Delete</button></div>`)}</div>`;
    root.querySelector("[data-act=del]").addEventListener("click", () => {
      if (msg.to === m.id) msg.delTo = true;
      if (msg.from === m.id) msg.delFrom = true;
      S.save();
      go("/mail");
    });
    return;
  }

  if (toHandle !== null) {
    const to = S.byHandle(toHandle);
    const re = d.mail.find((x) => x.id === query.get("re"));
    const friends = S.friendsOf(m.id);
    root.innerHTML = `<div class="page narrow">${tabs}${box("Write a message", `<form class="form" id="mf">
      <label>To <select name="to">${friends.map((f) => `<option value="${f.id}" ${to?.id === f.id ? "selected" : ""}>${esc(f.name)} (${esc(f.handle)})</option>`).join("")}${to && !friends.some((f) => f.id === to.id) ? `<option value="${to.id}" selected>${esc(to.name)}</option>` : ""}</select></label>
      <label>Subject<input name="subject" maxlength="80" value="${re ? "Re: " + esc(re.subject.replace(/^Re: /, "")) : ""}"></label>
      <label>Message<textarea name="body" rows="7" maxlength="4000"></textarea></label>
      <button class="btn">Send</button></form>`)}</div>`;
    root.querySelector("#mf").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const target = S.user(f.to.value);
      if (!target) return toast("Pick who to send it to.");
      if (S.isBlocked(target.id, m.id)) return toast("This person isn't taking messages from you.");
      if (!f.body.value.trim()) return toast("Write a message first.");
      S.add("mail", { id: uid("ml"), from: m.id, to: target.id, ts: Date.now(), subject: f.subject.value.trim().slice(0, 80), body: f.body.value.trim(), read: false, delFrom: false, delTo: false });
      if (!target.pw && target.kind !== "mascot") {
        setTimeout(() => {
          S.add("mail", { id: uid("ml"), from: target.id, to: m.id, ts: Date.now(), subject: "Re: " + (f.subject.value.trim() || "hi"), body: ["lol hiii!! got ur message", "omg yes!! let's hang out", "haha ok ok. ttyl!", "thnx for the msg!! ur the best"][Math.floor(Math.random() * 4)], read: false, delFrom: false, delTo: false });
          toast(`${target.name} wrote back!`);
          render();
        }, 3500);
      }
      toast("Message sent!");
      go("/mail?f=sent");
    });
    return;
  }

  const list = (folder === "sent" ? d.mail.filter((x) => x.from === m.id && !x.delFrom) : d.mail.filter((x) => x.to === m.id && !x.delTo)).sort((a, b) => b.ts - a.ts);
  root.innerHTML = `<div class="page narrow">${tabs}${box(folder === "sent" ? "Sent" : "Inbox", list.length ? `<ul class="mail-list">${list.map((x) => { const o = S.user(folder === "sent" ? x.to : x.from); return `<li class="${!x.read && folder !== "sent" ? "unread" : ""}"><a href="#/mail/${x.id}">${pic(o, "xs", false)}<span class="who">${esc(o?.name || "someone")}</span><span class="subj">${esc(x.subject || "(no subject)")}</span><span class="tiny">${ago(x.ts)}</span></a></li>`; }).join("")}</ul>` : empty("Nothing here yet."))}</div>`;
}

// ---------- blasts ----------
export function blastsPage(root, [id], query) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const d = S.data();
  if (id) {
    const b = d.blasts.find((x) => x.id === id);
    if (!b) return (root.innerHTML = `<div class="page narrow">${box("Not found", "")}</div>`);
    const u = S.user(b.from);
    const orig = b.repostOf ? d.blasts.find((x) => x.id === b.repostOf) : null;
    root.innerHTML = `<div class="page narrow"><p class="crumbs"><a href="#/blasts">← All blasts</a></p>${box(esc(b.subject), `
      <div class="msg-head">${pic(u, "sm")}<div>From ${nameLink(u)}<div class="tiny">${fmtDateTime(b.ts)}${orig ? ` · reposted from ${nameLink(S.user(orig.from))}` : ""}</div></div></div>
      <div class="msg-body">${escLines(b.body)}</div>
      <div class="btn-row"><button class="btn btn-small" data-act="repost">Repost to my friends</button>${b.from === m.id ? `<button class="btn btn-small btn-ghost" data-act="del">Delete</button>` : `<a class="btn btn-small btn-alt" href="#/mail?to=${encodeURIComponent(u.handle)}&re=">Reply privately</a>`}</div>`)}</div>`;
    root.querySelector("[data-act=repost]").addEventListener("click", () => {
      S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject: b.subject.startsWith("RE: ") ? b.subject : "RE: " + b.subject, body: b.body, repostOf: b.repostOf || b.id });
      toast("Reposted to all your friends!");
      go("/blasts");
    });
    root.querySelector("[data-act=del]")?.addEventListener("click", () => { S.remove("blasts", b.id); go("/blasts"); });
    return;
  }
  const friendIds = new Set(d.friends[m.id] || []);
  const list = d.blasts.filter((b) => friendIds.has(b.from) || b.from === m.id).sort((a, b) => b.ts - a.ts);
  root.innerHTML = `<div class="page narrow">
    ${box("Post a Blast", `<p class="tiny">A Blast goes out to <b>all your friends</b> at once. Surveys, show flyers, "repost this"… you know the drill.</p>
      <form class="form" id="bf" ${query.get("new") ? "" : ""}><label>Subject<input name="subject" maxlength="80" required></label><label>Message<textarea name="body" rows="5" maxlength="4000" required></textarea></label><button class="btn">Send Blast</button></form>`)}
    ${box("Blasts from your friends", list.length ? `<ul class="blast-list">${list.map((b) => { const u = S.user(b.from); return `<li>${pic(u, "xs")}<div><a href="#/blasts/${b.id}" class="blast-subj">${esc(b.subject)}</a><div class="tiny">from ${nameLink(u)} · ${ago(b.ts)}</div></div></li>`; }).join("")}</ul>` : empty("No blasts yet."))}
  </div>`;
  if (query.get("new")) root.querySelector("#bf [name=subject]").focus();
  root.querySelector("#bf").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.subject.value.trim() || !f.body.value.trim()) return toast("Add a subject and a message.");
    S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject: f.subject.value.trim().slice(0, 80), body: f.body.value.trim() });
    toast("Blast sent to all your friends!");
    render();
  });
}

// ---------- blogs ----------
export function blogPage(root, [handle]) {
  const u = S.byHandle(handle);
  if (!u) return (root.innerHTML = `<div class="page narrow">${box("Page not found", "")}</div>`);
  const m = S.me();
  const isMe = m?.id === u.id;
  const posts = S.data().posts.filter((p) => p.by === u.id).sort((a, b) => b.ts - a.ts);
  root.innerHTML = `<div class="page narrow">
    <p class="crumbs"><a href="${link(u)}">← ${esc(u.name)}'s page</a></p>
    <h1 class="page-title">${esc(u.name)}'s Blog</h1>
    ${isMe ? box("Write a post", `<form class="form" id="pf">
      <label>Title<input name="title" maxlength="100" required></label>
      <label>Post<textarea name="body" rows="7" maxlength="8000" required></textarea></label>
      <fieldset class="currently"><legend>Currently…</legend><div class="row2">
        <label>Mood<input name="mood" maxlength="30" value="${esc(m.mood)}"></label><label>Listening to<input name="listening" maxlength="60"></label>
        <label>Reading<input name="reading" maxlength="60"></label><label>Watching<input name="watching" maxlength="60"></label></div></fieldset>
      <button class="btn">Post it</button></form>`) : ""}
    ${posts.map((p) => postCard(p, u, m, true)).join("") || box("No posts yet", empty(isMe ? "Write your first post above!" : "Nothing posted yet."))}
  </div>`;
  root.querySelector("#pf")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    S.add("posts", { id: uid("po"), by: m.id, ts: Date.now(), title: f.title.value.trim().slice(0, 100), body: f.body.value.trim().slice(0, 8000), currently: { mood: f.mood.value.trim(), listening: f.listening.value.trim(), reading: f.reading.value.trim(), watching: f.watching.value.trim() }, props: [], comments: [] });
    toast("Posted!");
    render();
  });
  wirePosts(root, m);
}

function postCard(p, u, m, short = false) {
  const cur = Object.entries(p.currently || {}).filter(([, v]) => v);
  const gave = m && p.props.includes(m.id);
  return box(`<a href="#/post/${p.id}">${esc(p.title)}</a>`, `
    <div class="tiny">${fmtDateTime(p.ts)} by ${nameLink(u)}</div>
    ${cur.length ? `<div class="currently-box">${cur.map(([k, v]) => `<span><b>${k === "mood" ? "Mood" : k[0].toUpperCase() + k.slice(1)}:</b> ${esc(v)}</span>`).join("")}</div>` : ""}
    <div class="post-body">${escLines(short && p.body.length > 600 ? p.body.slice(0, 600) + "…" : p.body)}</div>
    <div class="post-foot"><button class="btn btn-tiny ${gave ? "btn-done" : ""}" data-props="${p.id}" ${!m || m.id === p.by ? "disabled" : ""}>👏 Props (${p.props.length})</button>
      <a href="#/post/${p.id}" class="tiny">${p.comments.length} comment${p.comments.length === 1 ? "" : "s"}</a>
      ${m?.id === p.by ? `<button class="link-btn" data-delpost="${p.id}">Delete</button>` : ""}</div>`, "post");
}

function wirePosts(root, m) {
  root.querySelectorAll("[data-props]").forEach((b) => b.addEventListener("click", () => {
    const p = S.find("posts", b.dataset.props);
    if (!p || !m) return;
    p.props = p.props.includes(m.id) ? p.props.filter((x) => x !== m.id) : [...p.props, m.id];
    S.save();
    render();
  }));
  root.querySelectorAll("[data-delpost]").forEach((b) => b.addEventListener("click", () => {
    if (!confirm("Delete this post?")) return;
    S.remove("posts", b.dataset.delpost);
    render();
  }));
}

export function postPage(root, [id]) {
  const p = S.find("posts", id);
  if (!p) return (root.innerHTML = `<div class="page narrow">${box("Post not found", "")}</div>`);
  const u = S.user(p.by);
  const m = S.me();
  root.innerHTML = `<div class="page narrow">
    <p class="crumbs"><a href="#/u/${encodeURIComponent(u.handle)}/blog">← ${esc(u.name)}'s blog</a></p>
    ${postCard(p, u, m)}
    ${box(`Comments (${p.comments.length})`, `
      ${m ? `<form class="form" id="pc"><textarea name="t" rows="3" maxlength="1000" placeholder="Say something nice…" aria-label="Comment"></textarea><button class="btn btn-small">Comment</button></form>` : `<p class="tiny"><a href="#/signin">Sign in</a> to comment.</p>`}
      <ul class="comments">${p.comments.slice().sort((a, b) => b.ts - a.ts).map((c) => { const f = S.user(c.from); return `<li class="comment"><div class="c-who">${pic(f, "sm")}<div class="tiny">${nameLink(f)}</div></div><div class="c-body"><div class="c-meta">${ago(c.ts)}</div><p>${escLines(c.text)}</p></div></li>`; }).join("") || `<li>${empty("No comments yet.")}</li>`}</ul>`)}
  </div>`;
  root.querySelector("#pc")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    if (!t) return;
    p.comments.push({ from: m.id, ts: Date.now(), text: t.slice(0, 1000) });
    S.save();
    render();
  });
  wirePosts(root, m);
}

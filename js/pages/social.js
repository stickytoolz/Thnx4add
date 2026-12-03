// Friends, add requests, mail, blasts (messages to all your friends) and blogs.
import { esc, escLines, ago, num, fmtDateTime, toast, uid } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, needSignIn, empty, link, modBtn, modReplyBtn } from "../ui.js";
import { render, go } from "../app.js";
import { surveyQuestions, surveyBody, SURVEY_TEMPLATES } from "../drama.js";
import { everyoneBlasts, audienceTag, audiencePicker } from "./home.js";

// ---------- friends ----------
const PER_PAGE = 40;
export function friendsPage(root, [handle], query) {
  const u = S.byHandle(handle);
  if (!u) return (root.innerHTML = `<div class="page narrow">${box("Page not found", "")}</div>`);
  const q = (query.get("q") || "").toLowerCase();
  const sort = ["new", "online", "name", "top"].includes(query.get("sort")) ? query.get("sort") : "new";
  const pg = Math.max(1, Number(query.get("p")) || 1);
  const everyone = S.friendsOf(u.id);
  let all = everyone.filter((f) => !q || f.name.toLowerCase().includes(q) || f.handle.includes(q));
  if (sort === "new") all = all.reverse();
  if (sort === "online") all = all.sort((a, b) => (b.onNow ? 1 : 0) - (a.onNow ? 1 : 0) || b.lastLogin - a.lastLogin);
  if (sort === "name") all = all.sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "top") all = all.sort((a, b) => ((u.top.indexOf(a.id) + 1) || 999) - ((u.top.indexOf(b.id) + 1) || 999));
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const shown = all.slice((pg - 1) * PER_PAGE, pg * PER_PAGE);
  const base = `#/u/${encodeURIComponent(u.handle)}/friends?sort=${sort}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="${link(u)}">← ${esc(u.name)}'s page</a></p>
    ${box(`${esc(u.name)}'s friends`, `
      <div class="friends-bar">
        <form class="form inline" id="ff"><input name="q" value="${esc(q)}" placeholder="Find a friend…" aria-label="Find a friend"><button class="btn btn-small">Find</button></form>
        <label class="sort-pick">Sort by <select name="sort">${[["new", "Newest friends"], ["online", "Online now"], ["name", "Name A–Z"], ["top", "Top friends first"]].map(([k, l]) => `<option value="${k}" ${k === sort ? "selected" : ""}>${l}</option>`).join("")}</select></label>
      </div>
      <p class="friend-count">Showing <b>${shown.length ? (pg - 1) * PER_PAGE + 1 : 0}–${(pg - 1) * PER_PAGE + shown.length}</b> of <b>${num(all.length)}</b> friends${q ? ` matching “${esc(q)}”` : ""}</p>
      <div class="grid-people">${shown.map((f) => personCard(f, `<div class="tiny">${f.onNow ? `<span class="on-now"><i></i><b>Online Now!</b></span>` : esc(f.city || "")}</div>`)).join("") || empty("No friends match.")}</div>
      ${pages > 1 ? `<nav class="pager">${Array.from({ length: pages }, (_, i) => `<a href="${base}&p=${i + 1}" class="${i + 1 === pg ? "on" : ""}">${i + 1}</a>`).join("")}</nav>` : ""}`)}
  </div>`;
  root.querySelector("#ff").addEventListener("submit", (e) => {
    e.preventDefault();
    go(`/u/${encodeURIComponent(u.handle)}/friends?sort=${sort}&q=${encodeURIComponent(e.target.q.value.trim())}`);
  });
  root.querySelector("[name=sort]").addEventListener("change", (e) => go(`/u/${encodeURIComponent(u.handle)}/friends?sort=${e.target.value}${q ? `&q=${encodeURIComponent(q)}` : ""}`));
  void everyone;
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
// Each side of a message keeps its own folder: inbox (or sent), saved, or trash.
const side = (msg, m) => (msg.to === m.id ? "To" : "From");
const inFolder = (msg, m, folder) => {
  const mineTo = msg.to === m.id, mineFrom = msg.from === m.id;
  if (folder === "inbox") return mineTo && !msg.delTo && !msg.trashTo && !msg.savedTo;
  if (folder === "saved") return (mineTo && msg.savedTo && !msg.trashTo && !msg.delTo) || (mineFrom && msg.savedFrom && !msg.trashFrom && !msg.delFrom);
  if (folder === "sent") return mineFrom && !msg.delFrom && !msg.trashFrom;
  if (folder === "trash") return (mineTo && msg.trashTo && !msg.delTo) || (mineFrom && msg.trashFrom && !msg.delFrom);
  return false;
};
const FOLDERS = [["inbox", "Inbox"], ["saved", "Saved"], ["sent", "Sent"], ["trash", "Trash"]];

export function mailPage(root, [id], query) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const d = S.data();
  const folder = FOLDERS.some(([k]) => k === query.get("f")) ? query.get("f") : "inbox";
  const toHandle = query.get("to");
  const count = (f) => d.mail.filter((x) => inFolder(x, m, f)).length;
  const unread = d.mail.filter((x) => inFolder(x, m, "inbox") && !x.read).length;
  const tabs = `<div class="subtabs">${FOLDERS.map(([k, l]) => `<a href="#/mail${k === "inbox" ? "" : "?f=" + k}" class="${folder === k && !id && toHandle === null ? "on" : ""}">${l}${k === "inbox" && unread ? ` (${unread})` : k !== "inbox" && count(k) ? ` (${count(k)})` : ""}</a>`).join("")}<a href="#/mail?to=" class="${toHandle !== null ? "on" : ""}">✎ Write</a></div>`;

  if (id) {
    const msg = d.mail.find((x) => x.id === id && (x.to === m.id || x.from === m.id));
    if (!msg) return (root.innerHTML = `<div class="page narrow">${tabs}${box("Not found", "")}</div>`);
    if (msg.to === m.id && !msg.read) { msg.read = true; S.save(); }
    const other = S.user(msg.to === m.id ? msg.from : msg.to);
    const k = side(msg, m);
    const trashed = msg["trash" + k], saved = msg["saved" + k];
    root.innerHTML = `<div class="page narrow">${tabs}${box(esc(msg.subject || "(no subject)"), `
      <div class="msg-head">${pic(S.user(msg.from), "sm")}<div>From ${nameLink(S.user(msg.from))} to ${nameLink(S.user(msg.to))}<div class="tiny">${fmtDateTime(msg.ts)}</div></div></div>
      <div class="msg-body">${escLines(msg.body)}</div>
      <div class="btn-row">${other && other.id !== m.id ? `<a class="btn btn-small" href="#/mail?to=${encodeURIComponent(other.handle)}&re=${msg.id}">Reply</a>` : ""}
        ${trashed ? `<button class="btn btn-small btn-alt" data-act="restore">Move back</button><button class="btn btn-small btn-ghost" data-act="forever">Delete forever</button>` : `<button class="btn btn-small btn-alt" data-act="save">${saved ? "★ Saved (unsave)" : "☆ Save"}</button><button class="btn btn-small btn-ghost" data-act="trash">Move to Trash</button>`}</div>`)}</div>`;
    const act = (n, fn) => root.querySelector(`[data-act=${n}]`)?.addEventListener("click", () => { fn(); S.save(); });
    act("save", () => { msg["saved" + k] = !saved; toast(saved ? "Moved back." : "Saved!"); render(); });
    act("trash", () => { msg["trash" + k] = true; toast("Moved to Trash."); go(folder === "inbox" ? "/mail" : "/mail?f=" + folder); });
    act("restore", () => { msg["trash" + k] = false; toast("Moved back."); render(); });
    act("forever", () => { if (!confirm("Delete this message forever?")) return; msg["del" + k] = true; go("/mail?f=trash"); });
    return;
  }

  if (toHandle !== null) {
    const to = S.byHandle(toHandle);
    const re = d.mail.find((x) => x.id === query.get("re"));
    const share = query.get("share") ? S.byHandle(query.get("share")) : null;
    const friends = S.friendsOf(m.id);
    const subject = re ? "Re: " + re.subject.replace(/^Re: /, "") : share ? `check out ${share.name}'s page!!` : "";
    const body = share ? `omg go look at ${share.name}'s page:\nthnx4add.com/${share.handle}\n\n${share.kind === "band" ? "their songs are sooo good" : "u guys would get along"}` : "";
    root.innerHTML = `<div class="page narrow">${tabs}${box(share ? `Send ${esc(share.name)}'s page to a friend` : "Write a message", `<form class="form" id="mf">
      ${share ? `<div class="share-card">${pic(share, "sm", false)}<div><b>${esc(share.name)}</b><div class="tiny">thnx4add.com/${esc(share.handle)}</div></div></div>` : ""}
      <label>To <select name="to">${share ? `<option value="">Pick a friend…</option>` : ""}${friends.filter((f) => f.id !== share?.id).map((f) => `<option value="${f.id}" ${to?.id === f.id ? "selected" : ""}>${esc(f.name)} (${esc(f.handle)})</option>`).join("")}${to && !friends.some((f) => f.id === to.id) ? `<option value="${to.id}" selected>${esc(to.name)}</option>` : ""}</select></label>
      <label>Subject<input name="subject" maxlength="80" value="${esc(subject)}"></label>
      <label>Message<textarea name="body" rows="7" maxlength="4000">${esc(body)}</textarea></label>
      <button class="btn">Send</button></form>`)}</div>`;
    root.querySelector("#mf").addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const target = S.user(f.to.value);
      if (!target) return toast("Pick who to send it to.");
      if (S.isBlocked(target.id, m.id)) return toast("This person isn't taking messages from you.");
      if (!f.body.value.trim()) return toast("Write a message first.");
      S.add("mail", { id: uid("ml"), from: m.id, to: target.id, ts: Date.now(), subject: f.subject.value.trim().slice(0, 80), body: f.body.value.trim(), read: false, delFrom: false, delTo: false });
      if (!S.LIVE && !target.pw && target.kind !== "mascot") {
        setTimeout(() => {
          S.add("mail", { id: uid("ml"), from: target.id, to: m.id, ts: Date.now(), subject: "Re: " + (f.subject.value.trim() || "hi"), body: share ? ["omg ok I just added them lol", "haha their page is so cute", "wow thnx for sending!!"][Math.floor(Math.random() * 3)] : ["lol hiii!! got ur message", "omg yes!! let's hang out", "haha ok ok. ttyl!", "thnx for the msg!! ur the best"][Math.floor(Math.random() * 4)], read: false, delFrom: false, delTo: false });
          toast(`${target.name} wrote back!`);
          render();
        }, 3500);
      }
      toast("Message sent!");
      go("/mail?f=sent");
    });
    return;
  }

  const list = d.mail.filter((x) => inFolder(x, m, folder)).sort((a, b) => b.ts - a.ts);
  const title = FOLDERS.find(([k]) => k === folder)[1];
  root.innerHTML = `<div class="page narrow">${tabs}${box(title, list.length ? `<ul class="mail-list">${list.map((x) => { const o = S.user(x.from === m.id ? x.to : x.from); return `<li class="${!x.read && x.to === m.id ? "unread" : ""}"><a href="#/mail/${x.id}">${pic(o, "xs", false)}<span class="who">${x.from === m.id ? "To: " : ""}${esc(o?.name || "someone")}</span><span class="subj">${esc(x.subject || "(no subject)")}</span><span class="tiny">${ago(x.ts)}</span></a></li>`; }).join("")}</ul>` : empty(folder === "trash" ? "Trash is empty." : folder === "saved" ? "Nothing saved. Open a message and press Save to keep it here." : "Nothing here yet."), "", folder === "trash" && list.length ? `<button class="btn btn-tiny btn-ghost" data-act="empty">Empty Trash</button>` : "")}</div>`;
  root.querySelector("[data-act=empty]")?.addEventListener("click", () => {
    if (!confirm("Delete everything in Trash forever?")) return;
    list.forEach((x) => { if (x.to === m.id && x.trashTo) x.delTo = true; if (x.from === m.id && x.trashFrom) x.delFrom = true; });
    S.save();
    render();
  });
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
    const qs = surveyQuestions(b.body);
    root.innerHTML = `<div class="page narrow"><p class="crumbs"><a href="#/blasts">← All blasts</a></p>${box(esc(b.subject), `
      <div class="msg-head">${pic(u, "sm")}<div>From ${nameLink(u)}<div class="tiny">${fmtDateTime(b.ts)}${orig ? ` · reposted from ${nameLink(S.user(orig.from))}` : ""} ${audienceTag(b)}</div></div></div>
      <div class="msg-body">${escLines(b.body)}</div>
      ${qs ? `<details class="survey-take" ${query.get("take") ? "open" : ""}><summary class="btn btn-small btn-alt">📝 Take this survey (${qs.length} questions)</summary>
        <form class="form" id="sv">${qs.map((q, i) => `<label>${i + 1}. ${esc(q)}<input name="q${i}" maxlength="120"></label>`).join("")}
        <button class="btn">Post my answers as a Blast</button></form></details>` : ""}
      <div class="btn-row"><button class="btn btn-small" data-act="repost">Repost to my friends</button>${b.from === m.id ? `<button class="btn btn-small btn-ghost" data-act="del">Delete</button>` : `<a class="btn btn-small btn-alt" href="#/mail?to=${encodeURIComponent(u.handle)}&re=">Reply privately</a>`}${modBtn(b.id, b.from)}</div>`)}</div>`;
    root.querySelector("[data-act=repost]").addEventListener("click", () => {
      S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject: b.subject.startsWith("RE: ") ? b.subject : "RE: " + b.subject, body: b.body, repostOf: b.repostOf || b.id });
      toast("Reposted to all your friends!");
      go("/blasts");
    });
    root.querySelector("[data-act=del]")?.addEventListener("click", () => { S.remove("blasts", b.id); go("/blasts"); });
    root.querySelector("#sv")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.target;
      const body = qs.map((q, i) => `${i + 1}. ${q}: ${f["q" + i].value.trim()}`).join("\n") + "\n\nREPOST and tag ur Top 7!!";
      S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject: b.subject.startsWith("RE: ") ? b.subject : "RE: " + b.subject, body, repostOf: b.repostOf || b.id });
      toast("Your answers went out to all your friends!");
      go("/blasts");
    });
    return;
  }
  const friendIds = new Set(d.friends[m.id] || []);
  const tab = query.get("tab") === "everyone" ? "everyone" : "friends";
  const list = tab === "everyone" ? everyoneBlasts(m) : d.blasts.filter((b) => (friendIds.has(b.from) || b.from === m.id) && !S.isBlocked(m.id, b.from)).sort((a, b) => b.ts - a.ts);
  root.innerHTML = `<div class="page narrow">
    <nav class="subtabs" aria-label="Which Blasts"><a href="#/blasts" class="${tab === "friends" ? "on" : ""}">👥 Friends</a><a href="#/blasts?tab=everyone" class="${tab === "everyone" ? "on" : ""}">🌎 Everyone</a></nav>
    ${box("Post a Blast", `<p class="tiny">Send it to <b>your friends</b>, or share it with <b>everyone</b> on thnx4add. Surveys, show flyers, "repost this"… you know the drill.</p>
      <div class="survey-templates"><span class="tiny">Start a survey:</span>${SURVEY_TEMPLATES.map(([t], i) => `<button type="button" class="btn btn-tiny btn-alt" data-tpl="${i}">${esc(t)}</button>`).join("")}</div>
      <form class="form" id="bf"><label>Subject<input name="subject" maxlength="80" required></label><label>Message<textarea name="body" rows="5" maxlength="4000" required></textarea></label>${audiencePicker()}<button class="btn">Send Blast</button></form>`)}
    ${box(tab === "everyone" ? "Blasts for everyone" : "Blasts from your friends", list.length ? `<ul class="blast-list">${list.map((b) => { const u = S.user(b.from); return `<li>${pic(u, "xs")}<div><a href="#/blasts/${b.id}" class="blast-subj">${esc(b.subject)}</a> ${audienceTag(b)}${surveyQuestions(b.body) ? ` <a class="tag tag-survey" href="#/blasts/${b.id}?take=1">📝 survey</a>` : ""}<div class="tiny">from ${nameLink(u)} · ${ago(b.ts)} ${modBtn(b.id, b.from)}</div></div></li>`; }).join("")}</ul>` : empty("No blasts yet."))}
  </div>`;
  if (query.get("new")) root.querySelector("#bf [name=subject]").focus();
  root.querySelectorAll("[data-tpl]").forEach((btn) => btn.addEventListener("click", () => {
    const [title, qs] = SURVEY_TEMPLATES[Number(btn.dataset.tpl)];
    const f = root.querySelector("#bf");
    f.subject.value = `${title.toUpperCase()}!! repost!!`;
    f.body.value = surveyBody(qs);
    f.body.rows = 12;
    f.body.focus();
    toast("Fill in your answers after each question, then send!");
  }));
  root.querySelector("#bf").addEventListener("submit", (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.subject.value.trim() || !f.body.value.trim()) return toast("Add a subject and a message.");
    const audience = f.audience.value === "everyone" ? "everyone" : "friends";
    S.add("blasts", { id: uid("bl"), from: m.id, ts: Date.now(), subject: f.subject.value.trim().slice(0, 80), body: f.body.value.trim(), audience });
    toast(audience === "everyone" ? "Blast posted for everyone! 🌎" : "Blast sent to all your friends!");
    go(audience === "everyone" ? "/blasts?tab=everyone" : "/blasts");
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
      ${m?.id === p.by ? `<button class="link-btn" data-delpost="${p.id}">Delete</button>` : modBtn(p.id, p.by)}</div>`, "post");
}

function wirePosts(root, m) {
  root.querySelectorAll("[data-props]").forEach((b) => b.addEventListener("click", async () => {
    const p = S.find("posts", b.dataset.props);
    if (!p || !m) return;
    await S.act("props", p.id);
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
      <ul class="comments">${p.comments.map((c, i) => [c, i]).sort((a, b) => b[0].ts - a[0].ts).map(([c, i]) => { const f = S.user(c.from); return `<li class="comment"><div class="c-who">${pic(f, "sm")}<div class="tiny">${nameLink(f)}</div></div><div class="c-body"><div class="c-meta">${ago(c.ts)} ${modReplyBtn(p.id, "comments", i, c.from)}</div><p>${escLines(c.text)}</p></div></li>`; }).join("") || `<li>${empty("No comments yet.")}</li>`}</ul>`)}
  </div>`;
  root.querySelector("#pc")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const t = e.target.t.value.trim();
    if (!t) return;
    await S.act("reply", p.id, { text: t.slice(0, 1000) });
    render();
  });
  wirePosts(root, m);
}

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
        ${box("Demo videos", `<p class="tiny">The videos in this demo are little moving pictures made by the site, each with an original tune. Press play!</p>`)}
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
      <p class="tiny"><b>Demo:</b> no emails are actually sent, and the addresses stay in this browser.</p>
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
    toast(`${good.length} invite${good.length > 1 ? "s" : ""} sent! (pretend: this is a demo)`);
    render();
  });
  root.querySelector("[data-act=copy]")?.addEventListener("click", () => {
    navigator.clipboard?.writeText(`https://thnx4add.com/${m.handle}`).then(() => toast("Link copied!"), () => toast("Couldn't copy, but your link is shown above."));
  });
}

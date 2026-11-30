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

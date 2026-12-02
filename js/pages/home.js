// Your home dashboard after signing in.
import { esc, escLines, ago, num, toast } from "../util.js";
import * as S from "../store.js";
import { box, pic, nameLink, personCard, needSignIn, empty, link, isMusic } from "../ui.js";
import { render } from "../app.js";
import { signOf, horoscope, whoViewedBox } from "../era.js";
import { topDrama, badgesHtml, topSpots } from "../drama.js";
import { importBox, runImport, dismissImport } from "../importold.js";
import { homeNotifBox, wireHome } from "../pushui.js";

export function homePage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const d = S.data();
  const reqs = d.requests.filter((r) => r.to === m.id);
  const unread = d.mail.filter((x) => x.to === m.id && !x.read && !x.delTo).length;
  const myComments = S.commentsOn(m.id, { includeHidden: true });
  const pendingComments = myComments.filter((c) => c.approved === false).length;
  const friendIds = new Set((d.friends[m.id] || []));
  const updates = S.friendsOf(m.id).filter((u) => u.status).sort((a, b) => b.statusTs - a.statusTs).slice(0, 8);
  const blasts = d.blasts.filter((b) => friendIds.has(b.from) || b.from === m.id).sort((a, b) => b.ts - a.ts).slice(0, 6);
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
        ${(() => { const sg = signOf(m.birthday, m.details?.zodiac); return sg ? box(`${sg[1]} Your horoscope`, `<p class="tiny"><b>${sg[0]}</b> · today</p><p>${esc(horoscope(sg[0]))}</p>`, "horoscope") : ""; })()}
        ${box("Who viewed me", whoViewedBox(m.views || 0))}
        ${box("Your page link", `<div class="addr-box">thnx4add.com/<b>${esc(m.handle)}</b></div><button class="btn btn-small btn-alt" data-act="copy">Copy link</button>`)}
      </aside>
      <div class="home-main">
        ${importBox()}
        ${alerts.length ? `<section class="alerts">${alerts.map((a) => `<div class="alert">${a}</div>`).join("")}</section>` : ""}
        ${box("Top 7", `${badgesHtml(m.id, { you: true }) || `<p class="tiny">You're in <b>${spots.length}</b> people's Top friends.</p>`}
          ${drama.length ? `<ul class="drama">${drama.map((x) => `<li>${x.text} <span class="tiny">${ago(x.ts)}</span></li>`).join("")}</ul>` : `<p class="tiny">Nothing new yet… check back later 👀</p>`}
          ${spots.length ? `<p class="tiny">You're in: ${spots.map(({ u, spot }) => `${nameLink(u).replace(/ <span class="tag[^]*$/, "")} (#${spot})`).join(", ")}</p>` : ""}`, "drama-box")}
        ${box("Friend Updates", updates.length ? `<ul class="updates">${updates.map((u) => `<li>${pic(u, "xs")}<div>${nameLink(u)} <span class="upd">${esc(u.status)}</span><div class="tiny">${esc(u.moodFace)} ${ago(u.statusTs)}</div></div></li>`).join("")}</ul>` : empty("Add some friends to see their updates here."))}
        ${box("Blasts from your friends", blasts.length ? `<ul class="blast-list">${blasts.map((b) => { const u = S.user(b.from); return `<li>${pic(u, "xs")}<div><a href="#/blasts/${b.id}" class="blast-subj">${esc(b.subject)}</a><div class="tiny">from ${nameLink(u)} · ${ago(b.ts)}</div></div></li>`; }).join("")}</ul>` : empty("No blasts yet."), "", `<a class="btn btn-small" href="#/blasts?new=1">Post a Blast</a>`)}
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

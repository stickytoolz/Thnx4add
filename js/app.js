// thnx4add demo: page switching, the top bar, sign up / sign in, and pretend activity.
import { esc, $, toast, uid } from "./util.js";
import { logoMark } from "./art.js";
import * as S from "./store.js";
import * as T from "./tunes.js";
import { blankUser, MASCOT_ID, FOUNDER_ID } from "./seed.js";
import { PRESETS, DEFAULT_PRESET } from "./themes.js";
import { clearCustomCode } from "./customcode.js";
import { startAltCaps } from "./altcaps.js";
import { setTame } from "./tame.js";
import { stopSparkles } from "./aboutcode.js";
import { drawChat, chatWith } from "./chat.js";
import * as P from "./push.js";
import { startEra, classicOn, setClassic } from "./era.js";
import { box, pic, nameLink, personCard, isMusic } from "./ui.js";
import { homePage } from "./pages/home.js";
import { profilePage, commentsPage } from "./pages/profile.js";
import { editPage, layoutPage, topPage, settingsPage } from "./pages/edit.js";
import { friendsPage, requestsPage, mailPage, blastsPage, blogPage, postPage } from "./pages/social.js";
import { musicPage } from "./pages/music.js";
import { videosPage, invitePage, forumsPage, topicPage, classifiedsPage, schoolsPage, comedyPage, filmPage } from "./pages/community.js";
import { gamesPage, stopGames } from "./pages/games.js";
import { browsePage, groupsPage, groupPage, eventsPage, eventPage, picsPage, aboutPage, termsPage, privacyPage } from "./pages/extras.js";

const main = () => document.getElementById("main");

const routes = [
  [/^\/?$/, () => (S.me() ? homePage : landingPage)],
  [/^\/home$/, () => homePage],
  [/^\/signin$/, () => signInPage],
  [/^\/forgot$/, () => forgotPage],
  [/^\/signup$/, () => signUpPage],
  [/^\/u\/([^/]+)$/, () => profilePage],
  [/^\/u\/([^/]+)\/friends$/, () => friendsPage],
  [/^\/u\/([^/]+)\/pics$/, () => picsPage],
  [/^\/u\/([^/]+)\/blog$/, () => blogPage],
  [/^\/u\/([^/]+)\/comments$/, () => commentsPage],
  [/^\/post\/([^/]+)$/, () => postPage],
  [/^\/edit$/, () => editPage],
  [/^\/layout$/, () => layoutPage],
  [/^\/top$/, () => topPage],
  [/^\/settings$/, () => settingsPage],
  [/^\/requests$/, () => requestsPage],
  [/^\/mail(?:\/([^/]+))?$/, () => mailPage],
  [/^\/blasts(?:\/([^/]+))?$/, () => blastsPage],
  [/^\/browse$/, () => browsePage],
  [/^\/music$/, () => musicPage],
  [/^\/videos$/, () => videosPage],
  [/^\/invite$/, () => invitePage],
  [/^\/forums(?:\/([^/]+))?$/, () => forumsPage],
  [/^\/topic\/([^/]+)$/, () => topicPage],
  [/^\/classifieds$/, () => classifiedsPage],
  [/^\/schools$/, () => schoolsPage],
  [/^\/school\/([^/]+)$/, () => schoolsPage],
  [/^\/comedy$/, () => comedyPage],
  [/^\/film$/, () => filmPage],
  [/^\/games(?:\/([^/]+))?$/, () => gamesPage],
  [/^\/groups$/, () => groupsPage],
  [/^\/group\/([^/]+)$/, () => groupPage],
  [/^\/events$/, () => eventsPage],
  [/^\/event\/([^/]+)$/, () => eventPage],
  [/^\/about$/, () => aboutPage],
  [/^\/terms$/, () => termsPage],
  [/^\/privacy$/, () => privacyPage],
];

export function go(path) {
  if (location.hash === "#" + path) render();
  else location.hash = path;
}

function parseHash() {
  const raw = location.hash.replace(/^#/, "") || "/";
  const [path, qs] = raw.split("?");
  return { path: decodeURIComponent(path), query: new URLSearchParams(qs || "") };
}

export function render(opts = {}) {
  if (!S.isReady()) return;
  const keepY = opts.keepScroll ? window.scrollY : null;
  const { path, query } = parseHash();
  setTame(!S.me()?.showStrongLanguage);
  drawTopBar();
  drawChat();
  const root = main();
  root.className = "";
  root.removeAttribute("style");
  document.body.classList.remove("on-profile");
  clearCustomCode();
  stopSparkles();
  stopGames();
  for (const [re, pageFn] of routes) {
    const m = path.match(re);
    if (m) {
      try {
        pageFn()(root, m.slice(1).map((x) => (x === undefined ? x : decodeURIComponent(x))), query);
      } catch (e) {
        console.error(e);
        root.innerHTML = `<div class="page narrow">${box("Oops", `<p>That page hit a snag. <a href="#/">Go home</a></p>`)}</div>`;
      }
      window.scrollTo(0, keepY ?? 0);
      stopIfGone();
      const chatId = query.get("chat");
      if (chatId && S.me() && S.user(chatId)) chatWith(chatId);
      return;
    }
  }
  root.innerHTML = `<div class="page narrow">${box("Page not found", `<p>Nothing lives here. <a href="#/">Go home</a></p>`)}</div>`;
}

/** Leaving a page stops its song, unless the same song's player is on the new page too. */
function stopIfGone() {
  const key = T.nowPlaying();
  if (key && ![...document.querySelectorAll(".player")].some((p) => p.dataset.trackKey === key)) T.stop();
}

// ---------- top bar ----------
function counts(m) {
  const d = S.data();
  return {
    mail: d.mail.filter((x) => x.to === m.id && !x.read && !x.delTo && !x.trashTo).length,
    reqs: d.requests.filter((r) => r.to === m.id).length,
  };
}

function drawTopBar() {
  const m = S.me();
  const bar = document.getElementById("topbar");
  const { path } = parseHash();
  const tab = (href, label, badgeN = 0) => {
    const on = path === href.slice(1) || (href !== "#/" && path.startsWith(href.slice(1) + "/"));
    return `<a href="${href}" class="tab ${on ? "on" : ""}">${label}${badgeN ? ` <b class="count">${badgeN}</b>` : ""}</a>`;
  };
  const c = m ? counts(m) : { mail: 0, reqs: 0 };
  bar.innerHTML = `
    <div class="bar-inner">
      <a class="brand" href="#/" aria-label="thnx4add home">${logoMark(38)}<span class="word">thnx<em>4</em>add</span></a>
      <form class="search" role="search"><input name="q" placeholder="Find people, bands…" aria-label="Search people"><button aria-label="Search">Go</button></form>
      <div class="acct">${m ? `<button class="acct-me" data-act="acctmenu" aria-haspopup="true" aria-expanded="false" aria-controls="acct-menu">${pic(m, "xs", false)}<span>${esc(m.name)}</span><b aria-hidden="true">▾</b></button>
        <nav class="acct-menu" id="acct-menu" hidden aria-label="My account">
          <a href="#/u/${encodeURIComponent(m.handle)}">👤 My page</a>
          <a href="#/edit">✏️ Edit my page</a>
          <a href="#/layout">🎨 Layout</a>
          <a href="#/top">⭐ My Top 7</a>
          <a href="#/settings">⚙️ Settings</a>
          <a href="#/invite">📤 Invite friends</a>
          <button class="link-btn" data-act="signout">🚪 Sign out</button>
        </nav>` : `<a href="#/signin" class="btn btn-small btn-alt">Sign in</a><a href="#/signup" class="btn btn-small">Make a page</a>`}</div>
    </div>
    <nav class="tabs" aria-label="Main">
      ${m ? tab("#/home", "Home") + tab(`#/u/${encodeURIComponent(m.handle)}`, "My Page") : tab("#/", "Welcome")}
      ${tab("#/browse", "Browse")}${tab("#/music", "Music")}${tab("#/videos", "Videos")}
      ${m ? tab("#/blasts", "Blasts") + tab("#/mail", "Mail", c.mail) + tab("#/requests", "Adds", c.reqs) + tab("#/layout", "Layout") : ""}
      <button class="tab more-btn" data-act="more" aria-expanded="false" aria-controls="more-panel">More ▾</button>
    </nav>
    <nav class="more-panel" id="more-panel" hidden aria-label="More">
      ${[["#/settings", "Settings"], ["#/groups", "Groups"], ["#/events", "Events"], ["#/forums", "Forums"], ["#/classifieds", "Classifieds"], ["#/schools", "Schools"], ["#/comedy", "Comedy"], ["#/film", "Film"], ["#/games", "Games"], ["#/invite", "Invite friends"]].map(([h, l]) => tab(h, l)).join("")}
    </nav>`;
  const moreBtn = bar.querySelector("[data-act=more]");
  const morePanel = bar.querySelector("#more-panel");
  if (morePanel.querySelector(".tab.on")) { morePanel.hidden = false; moreBtn.setAttribute("aria-expanded", "true"); }
  moreBtn.addEventListener("click", () => {
    morePanel.hidden = !morePanel.hidden;
    moreBtn.setAttribute("aria-expanded", String(!morePanel.hidden));
  });
  bar.querySelector(".search").addEventListener("submit", (e) => {
    e.preventDefault();
    go("/browse?q=" + encodeURIComponent(e.target.q.value.trim()));
  });
  const acctBtn = bar.querySelector("[data-act=acctmenu]");
  const acctMenu = bar.querySelector("#acct-menu");
  const closeAcct = () => { if (acctMenu) { acctMenu.hidden = true; acctBtn.setAttribute("aria-expanded", "false"); } };
  acctBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    acctMenu.hidden = !acctMenu.hidden;
    acctBtn.setAttribute("aria-expanded", String(!acctMenu.hidden));
  });
  acctMenu?.addEventListener("click", (e) => { if (e.target.closest("a")) closeAcct(); });
  bar.querySelector("[data-act=signout]")?.addEventListener("click", async () => {
    T.stop();
    await Promise.race([P.disable(), new Promise((r) => setTimeout(r, 3000))]);
    await S.signOut();
    toast("Signed out. See ya!");
    go("/");
  });
}

// ---------- landing ----------
function landingPage(root) {
  const fresh = S.users().filter((u) => u.kind === "person").sort((a, b) => b.joined - a.joined).slice(0, 8);
  const acts = S.users().filter((u) => u.kind === "band").sort((a, b) => b.joined - a.joined).slice(0, 4);
  const pat = S.founder();
  root.innerHTML = `<div class="page">
    <section class="hero">
      <div class="hero-text">
        <h1>Bringing back <span class="hl">OG social media.</span></h1>
        <p class="hero-sub">Your page. Your people. Your song.</p>
        <p class="lead">Make a page that's 100% you: glittery layouts, a Page Track, your Top 7, and a wall full of comments from friends.</p>
        <p><a class="btn btn-big" href="#/signup">Make my page, it's free</a> <a class="btn btn-big btn-alt" href="#/browse">Look around</a></p>
        <p class="tiny">Already have a page? <a href="#/signin">Sign in</a></p>
      </div>
      <div class="hero-art" aria-hidden="true">
        <div class="sticker-stack"><span class="sticker st-glitter">thnx 4 the add!</span><span class="sticker st-pop">HIII!!</span><span class="sticker st-neon">Top 7 💖</span></div>
      </div>
    </section>
    <div class="cols-3">
      ${box("Fresh Faces", fresh.length ? `<div class="grid-people">${fresh.map((u) => personCard(u)).join("")}</div>` : `<p class="tiny">Be one of the first faces here! <a href="#/signup">Make your page</a>.</p>`)}
      ${box("Hear Something New", acts.length ? `<div class="grid-people">${acts.map((u) => personCard(u, `<div class="tiny">${esc(u.band.genre || "")}</div>`)).join("")}</div>` : `<p class="tiny">Got a band, a DJ name, jokes or films? <a href="#/signup?kind=band">Make a music, comedy or film page</a>.</p>`)}
      ${box("Say hi", pat ? `<div class="feat">${pic(pat, "md")}<div>${nameLink(pat)}<p class="tiny">Pat made thnx4add. Everyone gets Pat as a friend when they join, so your page never starts empty.</p></div></div>` : `<p class="tiny">Everyone who joins gets the founder as their first friend.</p>`)}
    </div>
  </div>`;
}

// ---------- sign up / sign in ----------
function signUpPage(root, _p, query) {
  const music = query?.get("kind") === "band" || !!query?.get("act");
  root.innerHTML = `<div class="page narrow">${box("Make your page", `
    <form class="form" id="su" novalidate>
      <fieldset class="seg"><legend>This page is for</legend>
        <label><input type="radio" name="kind" value="person" ${music ? "" : "checked"}> Me</label>
        <label><input type="radio" name="kind" value="band" ${music ? "checked" : ""}> A music, comedy or film page</label>
      </fieldset>
      <label class="act-pick">What kind of page?<select name="act"><option value="band">A band</option><option value="artist">A solo artist / singer / rapper</option><option value="dj">A DJ</option><option value="comedian" ${query?.get("act") === "comedian" ? "selected" : ""}>A comedian</option><option value="filmmaker" ${query?.get("act") === "filmmaker" ? "selected" : ""}>A filmmaker / video maker</option></select></label>
      <label>Display name<input name="name" maxlength="40" required autocomplete="nickname"></label>
      <label>Page address <span class="hint">letters, numbers, dots and underscores</span>
        <div class="addr"><span>thnx4add.com/</span><input name="handle" maxlength="24" required autocapitalize="off" spellcheck="false"></div></label>
      <label>Email <span class="hint">(for signing in; never shown on your page)</span><input name="email" type="email" required autocomplete="email" spellcheck="false"></label>
      <label>Password<input name="pw" type="password" minlength="6" required autocomplete="new-password"></label>
      <div class="row2">
        <label>Birthday<input name="birthday" type="date" required></label>
        <label>City<input name="city" maxlength="40"></label>
      </div>
      <label class="check"><input type="checkbox" name="ok" required> I'm 13 or older, I'll be nice, and I agree to the <a href="#/terms" target="_blank">rules</a> and <a href="#/privacy" target="_blank">privacy notes</a>.</label>
      <p class="form-err" role="alert"></p>
      <button class="btn btn-big">Make my page</button>
      <p class="tiny">Already have one? <a href="#/signin">Sign in</a></p>
    </form>`)}</div>`;
  const f = $("#su", root);
  const err = $(".form-err", f);
  const actPick = $(".act-pick", f);
  const showAct = () => (actPick.hidden = f.kind.value !== "band");
  f.querySelectorAll("input[name=kind]").forEach((r) => r.addEventListener("change", showAct));
  showAct();
  f.name.addEventListener("input", () => {
    if (!f.handle.dataset.touched) f.handle.value = f.name.value.toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 24);
  });
  f.handle.addEventListener("input", () => (f.handle.dataset.touched = "1"));
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = f.name.value.trim();
    const handle = f.handle.value.trim().toLowerCase();
    if (!name) return (err.textContent = "Pick a display name.");
    if (!/^[a-z0-9._]{3,24}$/.test(handle)) return (err.textContent = "Page address needs 3–24 letters, numbers, dots or underscores.");
    if (S.handleTaken(handle)) return (err.textContent = "That page address is taken. Try another!");
    const email = f.email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return (err.textContent = "Add your email address.");
    if (f.pw.value.length < 8) return (err.textContent = "Password needs at least 8 characters.");
    if (!f.birthday.value) return (err.textContent = "Add your birthday (you need to be 13 or older).");
    const age = (Date.now() - new Date(f.birthday.value)) / (365.25 * 864e5);
    if (!(age >= 13)) return (err.textContent = "You need to be 13 or older to make a page.");
    if (!f.ok.checked) return (err.textContent = "Please tick the box to agree.");
    const kind = f.kind.value;
    const btn = f.querySelector("button.btn-big");
    btn.disabled = true;
    btn.textContent = "Making your page…";
    const profile = {
      handle, name, kind, birthday: f.birthday.value, city: f.city.value.trim(),
      headline: kind === "band" ? ({ dj: "first mix up soon", artist: "new music coming!!", comedian: "first open mic this week, wish me luck", filmmaker: "new short film coming soon" }[f.act.value] || "new band, who dis") : "new here!! add me", mood: "excited", moodFace: "🤩",
      theme: { ...PRESETS[DEFAULT_PRESET], preset: DEFAULT_PRESET },
      band: kind === "band" ? { act: ["band", "artist", "dj", "comedian", "filmmaker"].includes(f.act.value) ? f.act.value : "band", genre: "", label: "Unsigned", members: "", songs: ["comedian", "filmmaker"].includes(f.act.value) ? [] : [{ name: f.act.value === "dj" ? "Demo Mix" : "Demo Song", seed: handle + "0", plays: 0 }], jokes: [], playsToday: 0, shows: [] } : null,
    };
    const r = await S.signUp({ email, password: f.pw.value, profile });
    if (r.error) {
      btn.disabled = false;
      btn.textContent = "Make my page";
      return (err.textContent = r.error);
    }
    toast("Your page is up! 🎉");
    go("/u/" + handle);
  });
}

function signInPage(root) {
  root.innerHTML = `<div class="page narrow">${box("Sign in", `
    <form class="form" id="si">
      <label>Email<input name="email" type="email" required autocapitalize="off" spellcheck="false" autocomplete="username"></label>
      <label>Password<input name="pw" type="password" required autocomplete="current-password"></label>
      <p class="form-err" role="alert"></p>
      <button class="btn btn-big">Sign in</button>
      <p class="tiny"><a href="#/forgot">Forgot your password?</a> · New here? <a href="#/signup">Make a page</a></p>
    </form>`)}</div>`;
  const f = $("#si", root);
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = f.querySelector("button");
    btn.disabled = true;
    const r = await S.signIn(f.email.value.trim(), f.pw.value);
    btn.disabled = false;
    if (r.error) {
      $(".form-err", f).textContent = r.error;
      if (r.noPage) go("/signup");
      return;
    }
    toast(`Welcome back, ${r.user.name}!`);
    go("/home");
  });
}

function forgotPage(root) {
  root.innerHTML = `<div class="page narrow">${box("Forgot your password?", `
    <form class="form" id="fp1">
      <p>Type the email you signed up with. We'll email you a <b>6-digit code</b>.</p>
      <label>Email<input name="email" type="email" required autocapitalize="off" spellcheck="false" autocomplete="username"></label>
      <p class="form-err" role="alert"></p>
      <button class="btn btn-big">Email me a code</button>
    </form>
    <form class="form" id="fp2" hidden>
      <p>Check your email (and spam folder) for the code.</p>
      <label>6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required></label>
      <label>New password<input name="pw" type="password" minlength="8" required autocomplete="new-password"></label>
      <p class="form-err" role="alert"></p>
      <button class="btn btn-big">Set new password</button>
      <p class="tiny"><button type="button" class="link-btn" data-act="again">Send a new code</button></p>
    </form>`)}</div>`;
  const f1 = $("#fp1", root), f2 = $("#fp2", root);
  let email = "";
  const send = async () => {
    const r = await S.sendResetCode(email);
    if (r.error) return ($(".form-err", f1).textContent = r.error);
    f1.hidden = true;
    f2.hidden = false;
    f2.code.focus();
    toast("Code sent! Check your email.");
  };
  f1.addEventListener("submit", async (e) => {
    e.preventDefault();
    email = f1.email.value.trim();
    if (!email) return;
    f1.querySelector("button").disabled = true;
    await send();
    f1.querySelector("button").disabled = false;
  });
  f2.querySelector("[data-act=again]").addEventListener("click", send);
  f2.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (f2.pw.value.length < 8) return ($(".form-err", f2).textContent = "Password needs at least 8 characters.");
    const btn = f2.querySelector("button.btn-big");
    btn.disabled = true;
    const r = await S.resetWithCode(email, f2.code.value.replace(/\s/g, ""), f2.pw.value);
    btn.disabled = false;
    if (r.error) return ($(".form-err", f2).textContent = r.error);
    toast("Password changed! You're signed in.");
    go(r.user ? "/home" : "/signin");
  });
}

// ---------- pretend activity: fake people answer you ----------
const REPLIES = ["thnx 4 the add!!", "omg hiii thnx for the add!", "yay new friend!! thnx 4 the add", "ty for the add!! love ur page"];
export function pretendReply(fromId, toId) {
  const u = S.user(toId);
  if (S.LIVE || !u || u.pw) return; // only made-up people answer automatically (never on the live site)
  setTimeout(() => {
    const r = S.pendingRequest(fromId, toId);
    if (!r) return;
    S.acceptRequest(r.id);
    S.addComment(fromId, toId, REPLIES[Math.floor(Math.random() * REPLIES.length)], "thnx");
    toast(`${u.name} accepted your add!`);
    render();
  }, 2200);
}

export { nameLink };

window.addEventListener("hashchange", render);
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href^='#/']");
  if (a && a.getAttribute("href") === location.hash) render();
});

// Founder tools: remove a post / reply, ban a page
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-mod], [data-modreply], [data-ban]");
  if (!b || !S.isFounder()) return;
  e.preventDefault();
  e.stopPropagation();
  if (b.dataset.ban) {
    const u = S.user(b.dataset.ban);
    if (!u || !confirm(`Ban ${u.name} (@${u.handle})?\n\nThis deletes their page, everything they posted, and their login, and stops that email from signing up again. This can't be undone.`)) return;
    if (prompt(`Type ${u.handle} to confirm`) !== u.handle) return toast("Not banned.");
    if (await S.modBan(u.id)) { toast(`${u.name} was banned.`); go("/home"); }
    return;
  }
  if (!confirm("Remove this for everyone?")) return;
  const ok = b.dataset.mod ? await S.modRemove(b.dataset.mod) : await S.modRemoveReply(b.dataset.modreply, b.dataset.list, Number(b.dataset.index));
  if (ok) { toast("Removed."); render({ keepScroll: true }); }
}, true);

// Tapping anywhere else (or pressing Esc) closes the account menu
function closeAcctMenu() {
  const menu = document.getElementById("acct-menu");
  if (!menu || menu.hidden) return;
  menu.hidden = true;
  document.querySelector("[data-act=acctmenu]")?.setAttribute("aria-expanded", "false");
}
document.addEventListener("click", (e) => { if (!e.target.closest(".acct")) closeAcctMenu(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAcctMenu(); });

// Footer: classic mode switch
const classicBtn = document.getElementById("classic-toggle");
if (classicBtn) {
  const label = () => (classicBtn.textContent = classicOn() ? "Classic mode: ON" : "Classic mode: off");
  label();
  classicBtn.addEventListener("click", () => { setClassic(!classicOn()); label(); });
}

// Live updates from other people: redraw, unless you're in the middle of typing or playing
let pendingRedraw = false;
function softRender() {
  const el = document.activeElement;
  const busy = el && (el.matches("input, textarea, select") || el.isContentEditable) && main().contains(el);
  if (busy || location.hash.startsWith("#/games/") || location.hash.startsWith("#/edit") || location.hash.startsWith("#/layout")) {
    pendingRedraw = true;
    drawTopBar();
    drawChat();
    return;
  }
  pendingRedraw = false;
  render({ keepScroll: true });
}
S.onRemote(softRender);
S.onPresence(() => drawChat());
S.onError((msg) => toast(msg));
document.addEventListener("focusout", () => { if (pendingRedraw) setTimeout(() => { if (!document.activeElement?.matches?.("input, textarea, select")) softRender(); }, 300); });

startEra();
startAltCaps(document.getElementById("main"));
P.register();
document.addEventListener("visibilitychange", () => { if (!document.hidden) P.clearShown(); });
S.init().then(() => { render(); P.refresh(); P.clearShown(); }).catch((e) => {
  console.error(e);
  main().innerHTML = `<div class="page narrow">${box("Can't reach thnx4add right now", `<p>Check your internet connection and try again.</p><p><button class="btn" id="retry">Try again</button></p>`)}</div>`;
  document.getElementById("retry")?.addEventListener("click", () => location.reload());
});

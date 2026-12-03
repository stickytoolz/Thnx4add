// Edit My Page, Layout maker, Top Friends picker, and Settings.
import { settingsNotifBox, wireSettings } from "../pushui.js";
import { esc, toast, shrinkImage, safeImg, fmtDate } from "../util.js";
import * as S from "../store.js";
import * as T from "../tunes.js";
import { SCENES, applyCustomCode, sceneHtml } from "../customcode.js";
import { classicOn, setClassic } from "../era.js";
import { PRESETS, FONTS, PATTERNS, BORDERS, EFFECTS, applyTheme, cleanTheme, themeToCode, codeToTheme } from "../themes.js";
import { TRACK_NAMES } from "../tunes.js";
import { parseMusicLink, embedHtml, SERVICES, appleSongId } from "../musiclinks.js";
import { SNIPPETS } from "../aboutcode.js";
import { watchScreens } from "../lcd.js";
import { box, pic, needSignIn, picOf, player, wirePlayers, trackKey, personCard } from "../ui.js";
import { render, go } from "../app.js";

const MOODS = [["🙂", "happy"], ["😎", "chill"], ["😝", "hyper"], ["😴", "sleepy"], ["🌧️", "melancholy"], ["🤩", "excited"], ["😤", "annoyed"], ["🥰", "in love"], ["🤓", "nerdy"], ["🎨", "creative"], ["🤘", "rockin"], ["👻", "spooky"], ["🍕", "hungry"], ["🙏", "grateful"], ["💪", "productive"]];
const HEREFOR = ["Friends", "Networking", "Dating", "Serious stuff", "Music", "Just looking"];
const ZODIAC = ["", "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"];

const field = (label, name, value, attrs = "") => `<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const area = (label, name, value, rows = 4, max = 2000) => `<label>${label}<textarea name="${name}" rows="${rows}" maxlength="${max}">${esc(value)}</textarea></label>`;
const select = (label, name, value, opts) => `<label>${label}<select name="${name}">${opts.map((o) => `<option ${o === value ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>`;

export function editPage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const band = m.kind === "band";
  root.innerHTML = `<div class="page">
    <h1 class="page-title">Edit my page</h1>
    <form id="ed" class="form edit-grid">
      <div>
        ${box("Pic", `<div class="pic-edit">${pic(m, "xl", false)}<div>
          <label class="btn btn-alt file-btn">Upload a pic<input type="file" name="pic" accept="image/*" hidden></label>
          ${safeImg(m.avatar) ? `<button type="button" class="link-btn" data-act="nopic">Use my drawn avatar instead</button>` : ""}
          <p class="tiny">Only upload pics you took or have permission to use.</p></div></div>`)}
        ${box("The Basics", `
          ${field("Display name", "name", m.name, 'maxlength="40" required')}
          ${field("Headline <span class=hint>(a quote under your name)</span>", "headline", m.headline, 'maxlength="90"')}
          <div class="row2">${field("Pronouns", "pronouns", m.pronouns, 'maxlength="20"')}${band ? "" : `<label>Birthday<input type="date" name="birthday" value="${esc(m.birthday)}"></label>`}</div>
          <div class="row2">${field("City", "city", m.city, 'maxlength="40"')}${field("State / region", "region", m.region, 'maxlength="40"')}</div>
          <label>Mood<div class="mood-pick">${MOODS.map(([f, w]) => `<label class="chip"><input type="radio" name="mood" value="${w}" data-face="${f}" ${m.mood === w ? "checked" : ""}>${f} ${w}</label>`).join("")}</div></label>
          ${field("…or type your own mood", "moodOwn", MOODS.some(([, w]) => w === m.mood) ? "" : m.mood, 'maxlength="24"')}`)}
        ${box("Page Track", `
          <fieldset class="seg track-src"><legend>Where's your song from?</legend>
            <label><input type="radio" name="tsrc" value="link" ${m.track?.embed ? "checked" : ""}> A real song (paste a link)</label>
            <label><input type="radio" name="tsrc" value="tune" ${!m.track?.embed && !m.track?.file ? "checked" : ""}> One of our tunes</label>
            ${m.track?.file ? `<label><input type="radio" name="tsrc" value="file" checked> My own music (upload)</label>` : ""}
          </fieldset>
          <div class="tsrc-panel" data-for="link">
            <p class="tiny">Paste a song link from <b>Spotify, Apple Music, YouTube, SoundCloud</b> or a <b>Bandcamp</b> embed code. That service's own player shows on your page, and <b>your visitors don't need an account</b> to listen.</p>
            <label>Song link<textarea name="songlink" rows="2" spellcheck="false" placeholder="https://open.spotify.com/track/…">${esc(m.track?.link || m.track?.embed || "")}</textarea></label>
            <p class="tiny link-msg" role="status"></p>
            <div id="link-preview"></div>
          </div>
          <div class="tsrc-panel" data-for="tune">
            <label>Our tunes<select name="trackSeed">${TRACK_NAMES.map((n, i) => `<option value="${i}" ${m.track?.name === n && !m.track?.file && !m.track?.embed ? "selected" : ""}>${esc(n)}</option>`).join("")}</select></label>
            <div id="track-preview"></div>
          </div>
          <div class="tsrc-panel" data-for="file">
            <p class="tiny">Only upload music <b>you made or have permission to share</b>.</p>
            <label class="btn btn-alt file-btn">Upload my own song (short, under 1.5 MB)<input type="file" name="song" accept="audio/*" hidden></label>
            ${m.track?.file ? `<p class="tiny">Using your upload: <b>${esc(m.track.name)}</b> <button type="button" class="link-btn" data-act="nosong">remove</button></p>` : ""}
          </div>
          <label class="check"><input type="checkbox" name="autoplay" ${m.autoplayOff ? "" : "checked"}> Play Page Tracks automatically when I open a page (on by default)</label>`)}
      </div>
      <div>
        ${box(band ? "About the music" : "About me", `
          ${area(band ? "About you / the band" : "About me", "aboutMe", m.aboutMe, 8, 8000)}
          <details class="flair"><summary>✨ Add some flair (code you can use)</summary>
            <p class="tiny">Tap a button to add it to your About Me, then change the words. You can also paste simple HTML like <code>&lt;b&gt;</code>, <code>&lt;font color&gt;</code>, <code>&lt;marquee&gt;</code> and <code>&lt;center&gt;</code>. Pictures need an https link. Put a YouTube link on its own line to show the video. Anything unsafe is removed automatically.</p>
            <div class="flair-btns">${SNIPPETS.map(([l], i) => `<button type="button" class="btn btn-tiny btn-alt" data-snip="${i}">${esc(l)}</button>`).join("")}</div>
          </details>
          <label class="check"><input type="checkbox" name="sparkle" ${m.sparkleCursor ? "checked" : ""}> Sparkles follow the mouse on my page</label>
          ${band ? area("Members (who plays what)", "members", m.band.members, 3, 400) : area("Looking to meet", "wantToMeet", m.wantToMeet, 3, 600)}`)}
        ${band ? box("Music info", `
          <label>This page is for<select name="act">${[["band", "A band"], ["artist", "A solo artist"], ["dj", "A DJ"], ["comedian", "A comedian"], ["filmmaker", "A filmmaker"]].map(([k, l]) => `<option value="${k}" ${(m.band.act || "band") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <div class="row2">${field("Genre", "genre", m.band.genre, 'maxlength="30"')}${select("Label", "label", m.band.label, ["Unsigned", "Indie", "Major", "Self-released"])}</div>
          ${m.band.act === "comedian" ? `<label>Jokes <span class="hint">(one per line, they show on your page)</span><textarea name="jokes" rows="5" maxlength="6000">${esc((m.band.jokes || []).join("\n"))}</textarea></label>` : ""}
          ${["comedian", "filmmaker"].includes(m.band.act) ? `<p class="tiny">Add your sets and films as videos on the <a href="#/videos?by=${encodeURIComponent(m.handle)}">Videos page</a>.</p>` : ""}
          <h3>Songs</h3><p class="tiny">Paste a link to each song (Spotify, Apple Music, YouTube, SoundCloud or a Bandcamp embed code). Leave a link blank to use one of our tunes. Visitors don't need an account to listen.</p>
          ${[0, 1, 2].map((i) => { const sg = m.band.songs[i] || {}; return `<div class="row2 song-edit"><input name="sn${i}" value="${esc(sg.name || "")}" placeholder="Song ${i + 1} name" aria-label="Song ${i + 1} name" maxlength="50"><input name="sl${i}" value="${esc(sg.link || sg.embed || "")}" placeholder="Song ${i + 1} link" aria-label="Song ${i + 1} link" spellcheck="false"></div>`; }).join("")}
          <h3>Upcoming shows</h3><div id="shows">${m.band.shows.map((s, i) => `<div class="row3 show-row"><input type="date" name="sd${i}" value="${new Date(s.date).toISOString().slice(0, 10)}" aria-label="Date"><input name="sv${i}" value="${esc(s.venue)}" placeholder="Venue" aria-label="Venue"><input name="sc${i}" value="${esc(s.city)}" placeholder="City" aria-label="City"></div>`).join("")}
          <div class="row3 show-row"><input type="date" name="sdnew" aria-label="New show date"><input name="svnew" placeholder="Venue" aria-label="New venue"><input name="scnew" placeholder="City" aria-label="New city"></div></div>
          <p class="tiny">Clear a show's venue to remove it.</p>`) : `
          ${box("Interests", ["general", "music", "movies", "tv", "books", "heroes"].map((k) => area(k === "tv" ? "TV" : k[0].toUpperCase() + k.slice(1), "i_" + k, m.interests[k], 2, 400)).join(""))}
          ${box("Details", `
            <div class="row2">${field("Relationship", "relationship", m.details.relationship, 'maxlength="30"')}${field("Hometown", "hometown", m.details.hometown, 'maxlength="40"')}</div>
            <fieldset class="chips"><legend>Here to meet</legend>${HEREFOR.map((h) => `<label class="chip"><input type="checkbox" name="herefor" value="${h}" ${m.details.herefor.includes(h) ? "checked" : ""}>${h}</label>`).join("")}</fieldset>
            <div class="row3">${select("Sign", "zodiac", m.details.zodiac, ZODIAC)}${select("Smoke", "smoke", m.details.smoke, ["", "No", "Sometimes", "Yes"])}${select("Drink", "drink", m.details.drink, ["", "No", "Socially", "Sometimes", "Yes"])}</div>
            <div class="row3">${select("Kids", "kids", m.details.kids, ["", "No", "Someday", "Not sure", "Yes"])}${field("School", "education", m.details.education, 'maxlength="40"')}${field("Job", "occupation", m.details.occupation, 'maxlength="40"')}</div>
            <p class="tiny">Every field is optional. Leave anything blank to hide it.</p>`)}
          ${box("School & Work", `
            <div class="row2">${field("School", "school", m.schools[0]?.name || "", 'maxlength="60"')}${field("Years", "years", m.schools[0]?.years || "", 'maxlength="20"')}</div>
            <div class="row2">${field("Work", "work", m.work[0]?.name || "", 'maxlength="60"')}${field("Role", "role", m.work[0]?.role || "", 'maxlength="40"')}</div>`)}`}
      </div>
      <div class="save-bar"><button class="btn btn-big">Save my page</button> <a href="#/u/${encodeURIComponent(m.handle)}" class="btn btn-alt">View my page</a></div>
    </form></div>`;

  const f = root.querySelector("#ed");
  const preview = () => {
    const i = Number(f.trackSeed.value);
    const tr = { seed: m.handle + "-" + i, name: TRACK_NAMES[i], by: "thnx4add tunes" };
    root.querySelector("#track-preview").innerHTML = player(m, tr, "preview:" + i, "Preview");
    wirePlayers(root.querySelector("#track-preview"));
  };
  preview();
  f.trackSeed.addEventListener("change", preview);
  const showSrc = () => root.querySelectorAll(".tsrc-panel").forEach((p) => (p.hidden = p.dataset.for !== f.tsrc.value));
  showSrc();
  f.querySelectorAll("input[name=tsrc]").forEach((r) => r.addEventListener("change", showSrc));
  const linkMsg = root.querySelector(".link-msg");
  let lastLink = "";
  const checkLink = () => {
    const raw = f.songlink.value.trim();
    if (raw === lastLink) return;
    lastLink = raw;
    const box = root.querySelector("#link-preview");
    if (!raw) { linkMsg.textContent = ""; box.innerHTML = ""; return; }
    const r = parseMusicLink(raw);
    if (r.error) { linkMsg.textContent = "⚠ " + r.error; linkMsg.classList.add("bad"); box.innerHTML = ""; return; }
    linkMsg.classList.remove("bad");
    linkMsg.textContent = `✓ ${SERVICES[r.service].name} link. ${SERVICES[r.service].note}`;
    box.innerHTML = embedHtml(r, "Preview");
    watchScreens(box);
  };
  f.songlink.addEventListener("input", checkLink);
  checkLink();

  f.pic.addEventListener("change", async () => {
    try {
      toast("Uploading…");
      m.avatar = await S.uploadImage(await shrinkImage(f.pic.files[0], 480), "avatars");
      S.save();
      toast("New pic saved!");
      render();
    } catch (e) { toast(e.message); }
  });
  root.querySelector("[data-act=nopic]")?.addEventListener("click", () => { m.avatar = ""; S.save(); render(); });
  f.song.addEventListener("change", () => {
    const file = f.song.files[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) return toast("That song is too big for now. Try one under 1.5 MB.");
    const r = new FileReader();
    r.onload = () => {
      m.track = { seed: m.handle, name: file.name.replace(/\.[^.]+$/, "").slice(0, 40), by: m.name, file: r.result };
      try { S.save(); toast("Song uploaded!"); } catch { toast("Couldn't save that song in this browser."); }
      render();
    };
    r.readAsDataURL(file);
  });
  root.querySelector("[data-act=nosong]")?.addEventListener("click", () => {
    m.track = { seed: m.handle, name: TRACK_NAMES[0], by: "thnx4add tunes", file: "" };
    S.save();
    render();
  });

  root.querySelectorAll("[data-snip]").forEach((b) => b.addEventListener("click", () => {
    const ta = f.aboutMe;
    const snip = SNIPPETS[Number(b.dataset.snip)][1];
    const at = ta.selectionStart ?? ta.value.length;
    ta.value = ta.value.slice(0, at) + (at && ta.value[at - 1] !== "\n" ? "\n" : "") + snip + "\n" + ta.value.slice(at);
    ta.focus();
  }));

  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const v = (n) => (f[n]?.value ?? "").trim();
    if (!v("name")) return toast("Your page needs a display name.");
    m.name = v("name").slice(0, 40);
    m.headline = v("headline").slice(0, 90);
    m.pronouns = v("pronouns").slice(0, 20);
    if (!band) m.birthday = v("birthday");
    m.city = v("city"); m.region = v("region");
    const own = v("moodOwn");
    const picked = f.querySelector("input[name=mood]:checked");
    if (own) { m.mood = own.slice(0, 24); m.moodFace = "💭"; }
    else if (picked) { m.mood = picked.value; m.moodFace = picked.dataset.face; }
    m.aboutMe = v("aboutMe").slice(0, 8000);
    m.sparkleCursor = f.sparkle.checked;
    m.autoplayOff = !f.autoplay.checked;
    const srcPick = f.tsrc.value;
    if (srcPick === "link") {
      const r = parseMusicLink(f.songlink.value);
      if (r.error) return toast(r.error);
      const same = m.track?.embed === r.embed;
      m.track = { seed: m.handle, name: same ? m.track.name || "" : "", by: same ? m.track.by || "" : "", preview: same ? m.track.preview || "" : "", file: "", service: r.service, embed: r.embed, height: r.height, link: r.link };
      if (r.service === "apple" && !m.track.preview) {
        // look up the song name, artist and 30-second preview for the retro player
        const want = r.embed;
        S.appleSong(appleSongId(r.link)).then((x) => {
          if (!x || m.track?.embed !== want) return;
          Object.assign(m.track, { name: x.name, by: x.artist, preview: x.preview, link: x.link || m.track.link });
          S.save();
        });
      }
    } else if (srcPick === "tune" || !m.track?.file) {
      const i = Number(f.trackSeed.value);
      m.track = { seed: m.handle + "-" + i, name: TRACK_NAMES[i], by: "thnx4add tunes", file: "" };
    }
    if (band) {
      m.band.members = v("members").slice(0, 400);
      m.band.genre = v("genre").slice(0, 30);
      if (["band", "artist", "dj", "comedian", "filmmaker"].includes(v("act"))) m.band.act = v("act");
      if (f.jokes) m.band.jokes = v("jokes").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20).map((x) => x.slice(0, 280));
      m.band.label = v("label");
      const shows = [];
      m.band.shows.forEach((s, i) => {
        const venue = v("sv" + i);
        if (venue) shows.push({ date: Date.parse(v("sd" + i)) || s.date, venue: venue.slice(0, 60), city: v("sc" + i).slice(0, 40) });
      });
      if (v("svnew") && v("sdnew")) shows.push({ date: Date.parse(v("sdnew")), venue: v("svnew").slice(0, 60), city: v("scnew").slice(0, 40) });
      m.band.shows = shows;
      const songs = [];
      for (const i of [0, 1, 2]) {
        const name = v("sn" + i).slice(0, 50), raw = v("sl" + i);
        const old = m.band.songs[i] || { seed: m.handle + i, plays: 0 };
        if (raw) {
          const r = parseMusicLink(raw);
          if (r.error) return toast(`Song ${i + 1}: ${r.error}`);
          songs.push({ ...old, name, service: r.service, embed: r.embed, height: r.height, link: r.link });
        } else if (name || m.band.songs[i]) {
          songs.push({ seed: old.seed || m.handle + i, plays: old.plays || 0, name: name || old.name || `Song ${i + 1}` });
        }
      }
      m.band.songs = songs.length ? songs : [{ name: "Demo Song", seed: m.handle + "0", plays: 0 }];
      // Apple Music songs: look up the name and 30-second preview for the band player
      m.band.songs.forEach((sg) => {
        if (sg.service !== "apple" || sg.preview) return;
        const want = sg.embed;
        S.appleSong(appleSongId(sg.link || sg.embed)).then((x) => {
          if (!x || sg.embed !== want) return;
          Object.assign(sg, { preview: x.preview, link: x.link || sg.link, name: sg.name && !/^Song \d+$/.test(sg.name) ? sg.name : x.name });
          S.save();
        });
      });
    } else {
      m.wantToMeet = v("wantToMeet").slice(0, 600);
      for (const k of ["general", "music", "movies", "tv", "books", "heroes"]) m.interests[k] = v("i_" + k).slice(0, 400);
      for (const k of ["relationship", "hometown", "zodiac", "smoke", "drink", "kids", "education", "occupation"]) m.details[k] = v(k).slice(0, 40);
      m.details.herefor = [...f.querySelectorAll("input[name=herefor]:checked")].map((x) => x.value);
      m.schools = v("school") ? [{ name: v("school").slice(0, 60), years: v("years").slice(0, 20) }] : [];
      m.work = v("work") ? [{ name: v("work").slice(0, 60), role: v("role").slice(0, 40) }] : [];
    }
    S.save();
    T.stop();
    toast("Page saved!");
    go("/u/" + m.handle);
  });
}

// ---------- Layout maker ----------
export function layoutPage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  let t = cleanTheme(m.theme);
  const color = (label, k) => `<label class="color">${label}<input type="color" name="${k}" value="${t[k]}"></label>`;
  const opts = (name, list, cur, labels = {}) => `<select name="${name}">${list.map((x) => `<option value="${x}" ${x === cur ? "selected" : ""}>${labels[x] || x}</option>`).join("")}</select>`;
  root.innerHTML = `<div class="page">
    <h1 class="page-title">Layout maker</h1>
    <p class="lead">Make your page look like <i>you</i>. Pick a starter, then tweak anything.</p>
    <div class="layout-grid">
      <div>
        ${box("Starters", `<h3 class="preset-head">Plain colors</h3><div class="presets">${Object.entries(PRESETS).filter(([, p]) => p.group === "plain").map(([k, p]) => `<button type="button" class="preset plain" data-preset="${k}"><span></span>${esc(p.name)}</button>`).join("")}</div>
          <h3 class="preset-head">Fun themes</h3><div class="presets">${Object.entries(PRESETS).filter(([, p]) => p.group !== "plain").map(([k, p]) => `<button type="button" class="preset" data-preset="${k}"><span></span>${esc(p.name)}</button>`).join("")}</div>`)}
        <form id="lf" class="form">
          ${box("Colors", `<div class="colors">${color("Background", "bg")}${color("Pattern", "patternColor")}${color("Boxes", "panel")}${color("Text", "text")}${color("Headings", "heading")}${color("Links", "link")}${color("Accent", "accent")}${color("Banner", "banner")}</div>
            <label>See-through boxes <input type="range" name="panelAlpha" min="40" max="100" value="${t.panelAlpha}"></label>`)}
          ${box("Style", `
            <div class="row2"><label>Pattern ${opts("pattern", Object.keys(PATTERNS), t.pattern)}</label><label>Box edges ${opts("border", BORDERS, t.border)}</label></div>
            <div class="row2"><label>Text font ${opts("font", Object.keys(FONTS), t.font)}</label><label>Heading font ${opts("headFont", Object.keys(FONTS), t.headFont)}</label></div>
            <div class="row2"><label>Effect ${opts("effect", EFFECTS, t.effect)}</label><label>Rounded corners <input type="range" name="radius" min="0" max="30" value="${t.radius}"></label></div>
            <label class="btn btn-alt file-btn">Use my own background picture<input type="file" name="bgfile" accept="image/*" hidden></label>
            <button type="button" class="link-btn" data-act="nobg" ${t.bgImage ? "" : "hidden"}>Remove background picture</button>`)}
          ${box("HTML backgrounds", `
            <label>Moving background ${opts("scene", Object.keys(SCENES), t.scene, Object.fromEntries(Object.entries(SCENES).map(([k, v]) => [k, v.name])))}</label>
            <p class="tiny">Got background code? Paste it here, old-school style. Works with <code>&lt;body background="…"&gt;</code>, <code>&lt;style&gt;…&lt;/style&gt;</code>, or plain CSS. Pictures must be <b>https://</b> links you have the right to use.</p>
            <textarea name="custom" rows="7" spellcheck="false" aria-label="Background code" placeholder='&lt;style&gt;
body { background: #000 url(https://example.com/stars.gif) repeat; }
.box { border: 3px dashed hotpink; }
h2 { color: lime; text-shadow: 0 0 6px lime; }
&lt;/style&gt;'>${esc(t.code)}</textarea>
            <div class="btn-row"><button type="button" class="btn btn-small btn-alt" data-act="trycode">Try it</button><button type="button" class="btn btn-small btn-ghost" data-act="clearcode">Clear code</button></div>
            <p class="tiny code-report" role="status"></p>
            <details class="tiny"><summary>What can I style?</summary><p>Page: <code>body</code> · Boxes: <code>.box</code> <code>.box-head</code> <code>.box-body</code> · Text: <code>h1</code> <code>h2</code> <code>h3</code> <code>p</code> <code>a</code> · Your banner: <code>.banner</code> <code>.name</code> <code>.headline</code> <code>.mood</code> · Friends: <code>.top8</code> <code>.person</code> <code>.pic</code> · Wall: <code>.comment</code> · Music: <code>.player</code> · Tables: <code>table</code> <code>th</code> <code>td</code></p>
            <p>You can change backgrounds, colors, fonts, borders, shadows and our animations (<code>t4a-spin</code>, <code>t4a-pulse</code>, <code>t4a-rainbow</code>, <code>t4a-float</code>). Scripts, embeds and anything that could cover the site's buttons get removed for safety.</p></details>`)}
          ${box("Layout codes", `<p class="tiny">Share your layout with friends, or paste a code someone gave you.</p>
            <textarea name="code" rows="3" aria-label="Layout code" spellcheck="false"></textarea>
            <div class="btn-row"><button type="button" class="btn btn-small btn-alt" data-act="getcode">Get my code</button><button type="button" class="btn btn-small btn-alt" data-act="usecode">Use pasted code</button></div>`)}
          <div class="save-bar"><button class="btn btn-big">Save layout</button></div>
        </form>
      </div>
      <div class="preview-wrap"><div class="tiny">Live preview</div><div id="pv" class="themed preview"><div class="profile" data-owner="preview">
        <section class="banner"><div class="banner-pic"><img class="pic pic-lg" src="${picOf(m)}" alt=""></div><div class="banner-text"><h1 class="p-name">${esc(m.name)}</h1><p class="p-headline">“${esc(m.headline || "your headline here")}”</p><p class="p-mood">${esc(m.moodFace)} Mood: <b>${esc(m.mood)}</b></p></div></section>
        <section class="box"><header class="box-head"><h2>About ${esc(m.name)}</h2></header><div class="box-body"><p>This is how your boxes will look. <a href="#/layout">This is a link.</a></p></div></section>
        <section class="box"><header class="box-head"><h2>Top 7</h2></header><div class="box-body"><div class="grid-people small">${S.friendsOf(m.id).slice(0, 4).map((u) => personCard(u)).join("")}</div></div></section>
      </div></div></div>
    </div></div>`;
  const pv = root.querySelector("#pv");
  const f = root.querySelector("#lf");
  const pvWrap = pv.querySelector(".profile");
  const report = f.querySelector(".code-report");
  const showExtras = () => {
    pvWrap.querySelector(".scene")?.remove();
    if (t.scene !== "none") pvWrap.insertAdjacentHTML("afterbegin", sceneHtml(t.scene));
    const res = applyCustomCode(t.code, '.profile[data-owner="preview"]');
    report.textContent = t.code ? `Using ${res.kept.length} style rule${res.kept.length === 1 ? "" : "s"}${res.dropped ? `, skipped ${res.dropped} thing${res.dropped === 1 ? "" : "s"} that aren't allowed` : ""}.` : "";
  };
  const fill = () => {
    for (const k of ["bg", "patternColor", "panel", "text", "heading", "link", "accent", "banner", "pattern", "border", "font", "headFont", "effect", "radius", "panelAlpha", "scene"]) f[k].value = t[k];
    f.custom.value = t.code;
    f.querySelector("[data-act=nobg]").hidden = !t.bgImage;
    applyTheme(pv, t);
    showExtras();
  };
  root.querySelectorAll("[data-preset]").forEach((b) => {
    const p = PRESETS[b.dataset.preset];
    b.style.setProperty("--a", p.bg);
    b.style.setProperty("--b", p.heading);
    b.style.setProperty("--c", p.panel);
  });
  const read = () => {
    const next = { ...t };
    for (const k of ["bg", "patternColor", "panel", "text", "heading", "link", "accent", "banner", "pattern", "border", "font", "headFont", "effect"]) next[k] = f[k].value;
    next.radius = Number(f.radius.value);
    next.panelAlpha = Number(f.panelAlpha.value);
    next.scene = f.scene.value;
    next.preset = "";
    t = cleanTheme(next);
    applyTheme(pv, t);
    showExtras();
  };
  fill();
  f.addEventListener("input", (e) => { if (!["code", "bgfile", "custom"].includes(e.target.name)) read(); });
  f.querySelector("[data-act=trycode]").addEventListener("click", () => { t.code = f.custom.value.slice(0, 8000); showExtras(); });
  f.querySelector("[data-act=clearcode]").addEventListener("click", () => { t.code = ""; f.custom.value = ""; showExtras(); });
  root.querySelectorAll("[data-preset]").forEach((b) => b.addEventListener("click", () => {
    t = cleanTheme({ ...PRESETS[b.dataset.preset], preset: b.dataset.preset, scene: t.scene, code: t.code });
    fill();
  }));
  f.bgfile.addEventListener("change", async () => {
    try {
      const keep = t.bgImage;
      toast("Uploading…");
      t.bgImage = await S.uploadImage(await shrinkImage(f.bgfile.files[0], 1400), "backgrounds");
      t = cleanTheme(t);
      if (!t.bgImage) t.bgImage = keep;
      fill();
      toast("Background picture added. Only use pictures you have the right to use.");
    } catch (e) { toast(e.message); }
  });
  f.querySelector("[data-act=nobg]").addEventListener("click", () => { t.bgImage = ""; fill(); });
  f.querySelector("[data-act=getcode]").addEventListener("click", () => {
    f.code.value = themeToCode(t);
    f.code.select();
    navigator.clipboard?.writeText(f.code.value).then(() => toast("Layout code copied!"), () => {});
  });
  f.querySelector("[data-act=usecode]").addEventListener("click", () => {
    const got = codeToTheme(f.code.value);
    if (!got) return toast("That code didn't work. Check you copied all of it.");
    got.bgImage = t.bgImage;
    t = cleanTheme(got);
    fill();
    toast("Layout loaded! Hit Save to keep it.");
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    t.code = f.custom.value.slice(0, 8000);
    m.theme = cleanTheme(t);
    try { S.save(); } catch { /* ignore */ }
    toast("Layout saved!");
    go("/u/" + m.handle);
  });
}

// ---------- Top Friends ----------
export function topPage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const all = S.friendsOf(m.id);
  let top = m.top.filter((id) => all.some((u) => u.id === id));
  const count = 7;
  const draw = () => {
    const rest = all.filter((u) => !top.includes(u.id));
    root.innerHTML = `<div class="page">
      <h1 class="page-title">Pick your Top 7</h1>
      <p class="lead">Choose who shows up front and center on your page. (No pressure. Okay, a little pressure.)</p>
      <div class="cols-2 top-edit">
        ${box(`Your Top ${count}`, `
          <ol class="top-list">${top.slice(0, count).map((id, i) => { const u = S.user(id); return `<li>${pic(u, "sm", false)}<span class="grow">${i + 1}. ${esc(u.name)}</span>
            <button class="btn btn-tiny btn-alt" data-up="${i}" ${i === 0 ? "disabled" : ""} aria-label="Move up">▲</button>
            <button class="btn btn-tiny btn-alt" data-down="${i}" ${i === Math.min(count, top.length) - 1 ? "disabled" : ""} aria-label="Move down">▼</button>
            <button class="btn btn-tiny btn-ghost" data-out="${id}" aria-label="Remove">✕</button></li>`; }).join("") || "<li class='empty'>Nobody yet. Add from the right.</li>"}</ol>
          <p class="tiny">${Math.min(top.length, count)} of ${count} spots filled</p>
          <button class="btn btn-big" data-act="save">Save Top ${count}</button>`)}
        ${box(`All friends (${all.length})`, `<div class="grid-people small">${rest.map((u) => `<div class="person">${pic(u, "md", false)}<div class="person-name">${esc(u.name)}</div><button class="btn btn-tiny" data-in="${u.id}" ${top.length >= count ? "disabled" : ""}>+ Top</button></div>`).join("") || "<p class='empty'>Everyone's already in!</p>"}</div>`)}
      </div></div>`;
    root.querySelectorAll("[data-up]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.up; [top[i - 1], top[i]] = [top[i], top[i - 1]]; draw(); }));
    root.querySelectorAll("[data-down]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.down; [top[i + 1], top[i]] = [top[i], top[i + 1]]; draw(); }));
    root.querySelectorAll("[data-out]").forEach((b) => b.addEventListener("click", () => { top = top.filter((x) => x !== b.dataset.out); draw(); }));
    root.querySelectorAll("[data-in]").forEach((b) => b.addEventListener("click", () => { if (top.length < count) top.push(b.dataset.in); draw(); }));
    root.querySelector("[data-act=save]").addEventListener("click", () => {
      const before = m.top.slice(0, m.topCount);
      m.top = top.slice(0, count);
      m.topCount = count;
      S.save();
      const out = before.filter((id) => !m.top.includes(id)).map(S.user).filter((u) => u && u.kind !== "mascot");
      const newNo1 = m.top[0] && m.top[0] !== before[0] ? S.user(m.top[0]) : null;
      toast(out.length ? `Top ${count} saved! 😱 ${out[0].name} noticed they got bumped…` : newNo1 ? `Top ${count} saved! 👑 ${newNo1.name} is your new #1!` : `Top ${count} saved!`);
      go("/u/" + m.handle);
    });
  };
  draw();
}

// ---------- Settings ----------
export function settingsPage(root) {
  const m = S.me();
  if (!m) return (root.innerHTML = needSignIn());
  const blocked = m.blocked.map(S.user).filter(Boolean);
  root.innerHTML = `<div class="page narrow">
    <h1 class="page-title">Settings</h1>
    ${box("Privacy", `<form id="pf" class="form">
      <label class="check"><input type="checkbox" name="private" ${m.private ? "checked" : ""}> Private page: only friends see my full page</label>
      <label class="check"><input type="checkbox" name="approve" ${m.approveComments ? "checked" : ""}> I approve comments before they show up</label>
      <label class="check"><input type="checkbox" name="autoplay" ${m.autoplayOff ? "" : "checked"}> Play Page Tracks automatically when I open a page</label>
      <label class="check"><input type="checkbox" name="rating" ${m.ratingOff ? "" : "checked"}> Let people rate my page (1 to 10)</label>
      <label class="check"><input type="checkbox" name="dmfriends" ${m.dmFriendsOnly ? "checked" : ""}> Only friends can send me mail and chat</label>
      <label class="check"><input type="checkbox" name="showviews" ${m.showInViews ? "checked" : ""}> Show my name in "Who viewed me" when I visit someone's page</label>
      <label class="check"><input type="checkbox" name="tame" ${m.showStrongLanguage ? "" : "checked"}> Hide swear words and slurs (shows them as ★★★)</label>
      <button class="btn">Save</button></form>`)}
    ${box("Look & feel", `<form id="lookf" class="form">
      <label class="check"><input type="checkbox" name="classic" ${classicOn() ? "checked" : ""}> Classic mode: smaller, packed-in 2006-style pages</label>
      <p class="tiny">This one is saved on this device only.</p></form>`)}
    ${settingsNotifBox()}
    ${box("Blocked", blocked.length ? `<ul class="plain">${blocked.map((u) => `<li>${pic(u, "xs", false)} ${esc(u.name)} <button class="link-btn" data-unblock="${u.id}">Unblock</button></li>`).join("")}</ul>` : "<p class='empty'>You haven't blocked anyone.</p>")}
    ${box("Account", `<p>Page address: <b>thnx4add.com/${esc(m.handle)}</b><br>Member since ${fmtDate(m.joined)}</p>
      <button class="btn btn-ghost" data-act="delete">Delete my page</button>
      <p class="tiny">Deleting removes your page and everything you made, for good.</p>`)}
  </div>`;
  root.querySelector("#pf").addEventListener("submit", (e) => {
    e.preventDefault();
    m.private = e.target.private.checked;
    m.approveComments = e.target.approve.checked;
    m.autoplayOff = !e.target.autoplay.checked;
    m.ratingOff = !e.target.rating.checked;
    m.dmFriendsOnly = e.target.dmfriends.checked;
    m.showInViews = e.target.showviews.checked;
    m.showStrongLanguage = !e.target.tame.checked;
    S.save();
    toast("Settings saved!");
  });
  root.querySelector("#lookf").addEventListener("change", (e) => {
    setClassic(e.currentTarget.classic.checked);
    const ct = document.getElementById("classic-toggle");
    if (ct) ct.textContent = classicOn() ? "Classic mode: ON" : "Classic mode: off";
    toast("Saved!");
  });
  wireSettings(root);
  root.querySelectorAll("[data-unblock]").forEach((b) => b.addEventListener("click", () => {
    S.unblock(b.dataset.unblock);
    render();
  }));
  root.querySelector("[data-act=delete]").addEventListener("click", async () => {
    if (!confirm("Delete your page for good? Your comments, pics, posts and friends go too.")) return;
    if (prompt(`To be sure, type your page address (${m.handle}):`) !== m.handle) return toast("Not deleted.");
    const r = await S.deleteMe();
    if (r.error) return toast(r.error);
    toast("Your page was deleted. Bye for now!");
    go("/");
  });
}

export { trackKey };

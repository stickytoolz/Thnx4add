// Top 7: who has you in their Top 7 (and where), badges for being someone's #1,
// notices when you move up, down or out, and the pretend people reshuffling now and then.
// Also: page ratings and Blast surveys.
import * as S from "./store.js";
import { esc } from "./util.js";
import { nameLink } from "./ui.js";

/** Everyone who has `id` in their Top friends, with the spot (1 = #1). */
export function topSpots(id) {
  return S.users().filter((u) => u.id !== id).map((u) => ({ u, spot: u.top.slice(0, u.topCount).indexOf(id) + 1 })).filter((x) => x.spot > 0).sort((a, b) => a.spot - b.spot);
}

/** Little badges like "👑 #1 in Jade's Top 7". */
export function badgesHtml(id, { you = false, max = 4 } = {}) {
  const all = topSpots(id).filter((x) => x.spot <= 3);
  if (!all.length) return "";
  const spots = all.slice(0, max);
  const medal = ["👑", "🥈", "🥉"];
  const more = all.length - spots.length;
  return `<div class="top-badges">${more > 0 ? "" : ""}${spots.map(({ u, spot }) => `<span class="top-badge spot-${spot}">${medal[spot - 1]} ${you ? "You're " : ""}#${spot} in ${nameLink(u).replace(/ <span class="tag[^]*$/, "")}'s Top ${u.topCount}</span>`).join("")}${more > 0 ? `<span class="top-badge more">+${more} more</span>` : ""}</div>`;
}

/** The pretend people sometimes shuffle their Top 7 (at most every 10 minutes). */
function pretendShuffle(m) {
  if (S.LIVE) return; // real people shuffle their own Top 7 on the live site
  const now = Date.now();
  if (now - (m.lastShuffle || 0) < 10 * 60e3) return;
  m.lastShuffle = now;
  if (Math.random() > 0.6) return;
  const fakes = S.friendsOf(m.id).filter((u) => !u.pw && u.kind === "person");
  const u = fakes[Math.floor(Math.random() * fakes.length)];
  if (!u) return;
  const i = u.top.indexOf(m.id);
  if (i === -1) {
    // you got added!
    u.top.splice(Math.floor(Math.random() * Math.min(u.top.length, u.topCount)), 0, m.id);
    u.top = u.top.slice(0, u.topCount);
  } else if (Math.random() < 0.25) {
    u.top.splice(i, 1); // bumped out. the drama!
  } else {
    const j = Math.max(0, Math.min(u.top.length - 1, i + (Math.random() < 0.5 ? -1 : 1)));
    [u.top[i], u.top[j]] = [u.top[j], u.top[i]];
  }
}

/** Compares your Top 7 spots with last time and returns drama notices (newest first). */
export function topDrama(m) {
  pretendShuffle(m);
  const before = m.topSnap || null;
  const now = {};
  topSpots(m.id).forEach(({ u, spot }) => (now[u.id] = spot));
  const news = [];
  if (!before) {
    // first visit: a couple of starter notices so the box isn't empty
    topSpots(m.id).slice(0, 2).forEach(({ u, spot }, i) => news.push({ ts: Date.now() - (i + 1) * 3600e3, text: spot === 1 ? `👑 <b>${esc(u.name)}</b> made you <b>#1</b> in their Top ${u.topCount}!` : `😍 <b>${esc(u.name)}</b> put you in their Top ${u.topCount} at <b>#${spot}</b>!`, by: u.id }));
  } else {
    const ids = new Set([...Object.keys(before), ...Object.keys(now)]);
    ids.forEach((id) => {
      const u = S.user(id);
      if (!u) return;
      const a = before[id], b = now[id];
      if (a === b) return;
      const who = `<b>${esc(u.name)}</b>`;
      let text;
      if (!a) text = `😍 ${who} put you in their Top ${u.topCount} at <b>#${b}</b>!`;
      else if (!b) text = `😱 ${who} took you out of their Top ${u.topCount}. 😢`;
      else if (b < a) text = `🎉 You moved <b>up</b> in ${who}'s Top ${u.topCount}: #${a} → <b>#${b}</b>${b === 1 ? " 👑" : ""}`;
      else text = `😬 You moved <b>down</b> in ${who}'s Top ${u.topCount}: #${a} → #${b}`;
      news.push({ ts: Date.now(), text, by: id });
    });
  }
  m.topSnap = now;
  m.dramaLog = [...news, ...(m.dramaLog || [])].slice(0, 8);
  S.save();
  return m.dramaLog;
}

// ---------- page ratings ----------
export function rating(u) {
  const r = u.rating || { sum: 0, count: 0, by: {} };
  return { avg: r.count ? r.sum / r.count : 0, count: r.count, mine: (m) => (m ? r.by?.[m.id] || 0 : 0) };
}
export function rate(u, m, score) {
  const r = (u.rating = u.rating || { sum: 0, count: 0, by: {} });
  r.by = r.by || {};
  const old = r.by[m.id];
  if (old) { r.sum -= old; r.count--; }
  r.by[m.id] = score;
  r.sum += score;
  r.count++;
  S.save();
}

// ---------- surveys ----------
// Any Blast written like "1. Question: answer" (3 or more lines) counts as a survey you can take.
export function surveyQuestions(body) {
  const qs = [];
  String(body || "").split("\n").forEach((line) => {
    const m = line.match(/^\s*\d+\s*[.)]\s*(.+?)\s*[:?]\s*(.*)$/);
    if (m) qs.push(m[1].replace(/\s+$/, "") + (line.includes("?") && !line.includes(":") ? "?" : ""));
  });
  return qs.length >= 3 ? qs : null;
}

export const SURVEY_TEMPLATES = [
  ["30 Questions About Me", ["Name", "Nickname", "Birthday", "Favorite color", "Pepsi or Coke", "Last song you listened to", "Last movie you saw", "Celebrity crush", "Ever been in love", "Dream job", "Favorite food", "Favorite holiday", "Cats or dogs", "Night owl or early bird", "What's in your pocket right now", "Last person you texted", "Favorite TV show", "Biggest fear", "Can you whistle", "Ever been on TV", "Favorite smell", "Shoe size", "Number of pillows you sleep with", "What are you wearing", "Best friend", "Favorite word", "Most-used emoji", "Hidden talent", "Where do you want to live", "Who will repost this first"]],
  ["This or That", ["Summer or winter", "Beach or mountains", "Texting or calling", "Pizza or tacos", "Movies or TV", "Sweet or salty", "Early or late", "Mall or online shopping", "Rock or pop", "Glitter or no glitter"]],
  ["Last Time You…", ["Cried", "Laughed so hard it hurt", "Went to a concert", "Stayed up all night", "Changed your layout", "Got a new Top 7", "Ate fast food", "Sang out loud", "Danced", "Said I love you"]],
];

export function surveyBody(questions) {
  return questions.map((q, i) => `${i + 1}. ${q}: `).join("\n");
}

// The demo's pretend database. Everything lives in this browser only (localStorage),
// so nothing is sent anywhere. Swapping this file for a real database comes later.
import { uid } from "./util.js";
import { buildSeed, MUSIC_IDS, TOP_COUNT } from "./seed.js";

const KEY = "t4a-demo-v1";
let db = null;
let memoryOnly = false;
const subs = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return upgrade(JSON.parse(raw));
  } catch {
    memoryOnly = true;
  }
  return buildSeed();
}

/** Older saved demos: bring in pages and sections that were added to the site later. */
function upgrade(d) {
  // everyone's Top friends list is now a Top 7
  Object.values(d.users || {}).forEach((u) => { u.topCount = TOP_COUNT; u.top = (u.top || []).slice(0, TOP_COUNT); });
  const missing = MUSIC_IDS.filter((id) => !d.users[id]);
  const fresh = buildSeed();
  const newLists = Object.keys(fresh).filter((k) => !(k in d));
  if (!missing.length && !newLists.length) return d;
  newLists.forEach((k) => (d[k] = fresh[k]));
  for (const id of missing) {
    d.users[id] = fresh.users[id];
    const fr = (fresh.friends[id] || []).filter((f) => d.users[f]);
    d.friends[id] = fr;
    fr.forEach((f) => { d.friends[f] = [...new Set([...(d.friends[f] || []), id])]; });
    d.users[id].top = d.users[id].top.filter((f) => d.users[f]);
    d.comments.push(...fresh.comments.filter((c) => c.on === id && d.users[c.from]));
    d.photos.push(...fresh.photos.filter((p) => p.by === id));
  }
  return d;
}

export function data() {
  if (!db) {
    db = load();
    save();
  }
  return db;
}

export function save() {
  if (memoryOnly) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    memoryOnly = true;
  }
  subs.forEach((fn) => fn());
}

export function onSave(fn) {
  subs.add(fn);
}

export function resetDemo() {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  db = buildSeed();
  save();
}

export const storageWorks = () => !memoryOnly;

// ---------- people ----------
export const users = () => Object.values(data().users);
export const user = (id) => data().users[id] || null;
export const byHandle = (h) => users().find((u) => u.handle.toLowerCase() === String(h || "").toLowerCase()) || null;
export const me = () => user(data().session?.me);

export function friendsOf(id) {
  return (data().friends[id] || []).map(user).filter(Boolean);
}

export function areFriends(a, b) {
  return (data().friends[a] || []).includes(b);
}

export function isBlocked(byId, whoId) {
  return (user(byId)?.blocked || []).includes(whoId);
}

export function makeFriends(a, b) {
  const f = data().friends;
  f[a] = [...new Set([...(f[a] || []), b])];
  f[b] = [...new Set([...(f[b] || []), a])];
  const ua = user(a), ub = user(b);
  if (ua && ua.top.length < ua.topCount && !ua.top.includes(b)) ua.top.push(b);
  if (ub && ub.top.length < ub.topCount && !ub.top.includes(a)) ub.top.push(a);
}

export function unfriend(a, b) {
  const f = data().friends;
  f[a] = (f[a] || []).filter((x) => x !== b);
  f[b] = (f[b] || []).filter((x) => x !== a);
  const ua = user(a), ub = user(b);
  if (ua) ua.top = ua.top.filter((x) => x !== b);
  if (ub) ub.top = ub.top.filter((x) => x !== a);
  save();
}

export function pendingRequest(from, to) {
  return data().requests.find((r) => r.from === from && r.to === to) || null;
}

export function sendRequest(from, to, note = "") {
  if (from === to || areFriends(from, to) || pendingRequest(from, to)) return null;
  const back = pendingRequest(to, from);
  if (back) {
    acceptRequest(back.id);
    return "accepted";
  }
  const r = { id: uid("rq"), from, to, ts: Date.now(), note: String(note).slice(0, 200) };
  data().requests.push(r);
  save();
  return r;
}

export function acceptRequest(id) {
  const d = data();
  const r = d.requests.find((x) => x.id === id);
  if (!r) return;
  d.requests = d.requests.filter((x) => x.id !== id);
  makeFriends(r.from, r.to);
  save();
}

export function denyRequest(id) {
  const d = data();
  d.requests = d.requests.filter((x) => x.id !== id);
  save();
}

// ---------- comments ----------
export function commentsOn(id, { includeHidden = false } = {}) {
  return data().comments.filter((c) => c.on === id && (includeHidden || c.approved !== false)).sort((a, b) => b.ts - a.ts);
}

export function addComment(on, from, text, sticker = "", graphic = "") {
  const target = user(on);
  const c = {
    id: uid("cm"), on, from, ts: Date.now(),
    text: String(text || "").slice(0, 1000), sticker, graphic,
    approved: target?.approveComments && on !== from ? false : true,
  };
  data().comments.push(c);
  save();
  return c;
}

export function deleteComment(id) {
  data().comments = data().comments.filter((c) => c.id !== id);
  save();
}

// ---------- generic list helpers ----------
export function add(list, item) {
  data()[list].push(item);
  save();
  return item;
}

export function find(list, id) {
  return data()[list].find((x) => x.id === id) || null;
}

export function remove(list, id) {
  data()[list] = data()[list].filter((x) => x.id !== id);
  save();
}

// ---------- accounts (demo only: passwords never leave this browser) ----------
export async function hashPw(pw) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("t4a:" + pw));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function signOut() {
  const m = me();
  if (m) m.lastLogin = Date.now();
  data().session = { me: null };
  save();
}

export function signInAs(id) {
  const u = user(id);
  if (!u) return;
  u.lastLogin = Date.now();
  data().session = { me: id };
  save();
}

export function handleTaken(h) {
  return !!byHandle(h);
}

// The site's data, shared by everyone through Supabase.
// Pages read from a local copy (fast, simple), and every change is sent to the database.
// Other people's changes arrive live and update the local copy.
//
// Everything is one table of "docs" (see supabase/setup.sql). Each kind of doc lives in a
// list on the local copy, e.g. comments → data().comments.
import { uid } from "./util.js";
import { SUPABASE_URL, SUPABASE_KEY, PICS_URL } from "./config.js";
import { MASCOT_ID, TOP_COUNT, blankUser, mascotUser } from "./seed.js";

export const LIVE = true;

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

// kind → where it lives on the local copy
const LISTS = {
  comment: "comments", request: "requests", friendship: "friendships", blast: "blasts", post: "posts",
  photo: "photos", group: "groups", event: "events", mail: "mail", video: "videos", invite: "invites",
  classified: "classifieds", rating: "ratings", block: "blocks", chatmsg: "chatmsgs", score: "scoreList",
};
const KINDS = ["user", ...Object.keys(LISTS), "topic"];
// things worked out on this device that are never saved
const LOCAL_FIELDS = ["blocked", "rating", "onNow", "pw", "email", "views"]; // view counts live in a private table

/** JSON with keys in a fixed order, so the same data always gives the same text. */
function stable(v) {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  return JSON.stringify(v ?? null);
}

let db = emptyDb();
let myId = null;
const snap = new Map(); // id → JSON last seen on the server
const meta = new Map(); // id → { kind, owner, target }
const subs = new Set();
let ready = false;
let busy = false; // true while this page is signing in, so the sign-in isn't handled twice

function emptyDb() {
  return {
    users: {}, friends: {}, chats: {}, scores: {},
    comments: [], requests: [], friendships: [], blasts: [], posts: [], photos: [], groups: [], events: [],
    mail: [], videos: [], invites: [], classifieds: [], ratings: [], blocks: [], chatmsgs: [], scoreList: [],
    forums: { cats: [], topics: [] }, session: { me: null },
  };
}

function listFor(kind) {
  if (kind === "topic") return db.forums.topics;
  return db[LISTS[kind]];
}

function clean(kind, item) {
  if (kind !== "user") return item;
  const out = { ...item };
  LOCAL_FIELDS.forEach((k) => delete out[k]);
  return out;
}

function putRow(row) {
  const { id, kind, owner, target, data } = row;
  if (!KINDS.includes(kind)) return;
  meta.set(id, { kind, owner, target });
  snap.set(id, stable(data));
  const item = kind === "user" ? { ...blankUser({ id, handle: data.handle, name: data.name }), ...data, id } : { ...data, id };
  // update the existing object in place, so a page that's open (like Edit my page)
  // keeps pointing at the same thing and its changes still get saved
  const old = kind === "user" ? db.users[id] : listFor(kind).find((x) => x.id === id);
  if (old) {
    Object.keys(old).forEach((k) => delete old[k]);
    Object.assign(old, item);
  } else if (kind === "user") db.users[id] = item;
  else listFor(kind).push(item);
}

function dropRow(id) {
  const m = meta.get(id);
  meta.delete(id);
  snap.delete(id);
  if (!m) return;
  if (m.kind === "user") delete db.users[id];
  else {
    const list = listFor(m.kind);
    const i = list.findIndex((x) => x.id === id);
    if (i >= 0) list.splice(i, 1);
  }
}

/** Works out the things that come from other lists: friends, chats, scores, ratings, blocks, online now. */
function rebuild() {
  const f = {};
  const link = (a, b) => { (f[a] = f[a] || []).includes(b) || f[a].push(b); };
  db.friendships.forEach((x) => { if (db.users[x.a] && db.users[x.b]) { link(x.a, x.b); link(x.b, x.a); } });
  db.friends = f;
  const chats = {};
  db.chatmsgs.slice().sort((a, b) => a.ts - b.ts).forEach((x) => { const k = [x.from, x.to].sort().join("|"); (chats[k] = chats[k] || []).push(x); });
  db.chats = chats;
  const scores = {};
  db.scoreList.forEach((x) => (scores[x.game] = scores[x.game] || []).push(x));
  db.scores = scores;
  const now = Date.now();
  Object.values(db.users).forEach((u) => {
    u.blocked = db.blocks.filter((b) => b.from === u.id).map((b) => b.who);
    const rs = db.ratings.filter((r) => r.on === u.id);
    u.rating = { sum: rs.reduce((s, r) => s + (Number(r.score) || 0), 0), count: rs.length, by: Object.fromEntries(rs.map((r) => [r.from, r.score])) };
    u.onNow = u.kind === "mascot" || (now - (u.lastSeen || 0) < 5 * 60e3);
  });
}

// ---------- loading ----------
async function fetchAll() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("docs").select("id,kind,owner,target,data").order("created_at", { ascending: true }).range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  db = emptyDb();
  snap.clear();
  meta.clear();
  rows.forEach(putRow);
  db.session.me = myId && db.users[myId] ? myId : null;
  rebuild();
}

let channel = null;
function listen() {
  channel?.unsubscribe();
  channel = sb.channel("docs-live")
    .on("postgres_changes", { event: "*", schema: "public", table: "docs" }, (p) => {
      if (p.eventType === "DELETE") dropRow(p.old?.id);
      else {
        const before = snap.get(p.new.id);
        if (before === stable(p.new.data)) return;
        // someone just coming online (or still here) only updates the little "online" bits
        const presenceOnly = p.new.kind === "user" && before && stable({ ...JSON.parse(before), lastSeen: 0 }) === stable({ ...p.new.data, lastSeen: 0 });
        putRow(p.new);
        if (presenceOnly) { rebuild(); presenceSubs.forEach((fn) => fn()); return; }
      }
      rebuild();
      remoteSubs.forEach((fn) => fn(p));
    })
    .subscribe();
}
const remoteSubs = new Set();
const presenceSubs = new Set();
/** Call fn when someone comes online or goes away. */
export function onPresence(fn) { presenceSubs.add(fn); }
/** Call fn when someone else changes something. */
export function onRemote(fn) { remoteSubs.add(fn); }

/** Starts everything up: who's signed in, then all the public stuff. */
export async function init() {
  const { data } = await sb.auth.getSession();
  myId = data.session?.user?.id || null;
  await fetchAll();
  listen();
  ready = true;
  sb.auth.onAuthStateChange(async (event, session) => {
    const id = session?.user?.id || null;
    if (busy || id === myId) return;
    myId = id;
    await fetchAll();
    listen();
    remoteSubs.forEach((fn) => fn({ eventType: "AUTH" }));
  });
  setInterval(heartbeat, 2 * 60e3);
  heartbeat();
}

/** Keeps "Online Now!" true while the site is open. */
function heartbeat() {
  const m = me();
  if (!m || document.hidden) return;
  m.lastSeen = Date.now();
  save();
}

// ---------- saving ----------
let flushing = Promise.resolve();
let queued = false;

export function data() { return db; }

/** Sends whatever changed since last time to the database. */
export function save() {
  rebuild();
  subs.forEach((fn) => fn());
  if (queued) return;
  queued = true;
  flushing = flushing.then(() => new Promise((r) => setTimeout(r, 0))).then(flush).catch(() => {});
}

async function flush() {
  queued = false;
  if (!myId) return;
  const ups = [], deletes = [];
  const seen = new Set();
  const consider = (kind, item) => {
    if (!item?.id) return;
    seen.add(item.id);
    const body = clean(kind, item);
    const { id: _id, ...rest } = body;
    const json = stable(rest);
    if (snap.get(item.id) === json) return;
    const m = meta.get(item.id);
    const mine = !m || m.owner === myId;
    const asTarget = m && m.target === myId && (kind === "comment" || kind === "mail");
    if (mine || asTarget) ups.push({ id: item.id, kind, data: rest, isNew: !m, asTarget: !mine && asTarget, json });
  };
  Object.values(db.users).forEach((u) => consider("user", u));
  Object.entries(LISTS).forEach(([kind, key]) => db[key].forEach((x) => consider(kind, x)));
  db.forums.topics.forEach((x) => consider("topic", x));
  for (const [id, m] of meta) if (!seen.has(id) && (m.owner === myId || m.target === myId)) deletes.push(id);

  // your page first, then everything else, then deletes (so "accept" works: friendship before removing the add)
  ups.sort((a, b) => (a.kind === "user" ? 0 : 1) - (b.kind === "user" ? 0 : 1));
  for (const u of ups) {
    const q = u.isNew
      ? sb.from("docs").insert({ id: u.id, kind: u.kind, data: u.data }).select("id,kind,owner,target,data").single()
      : sb.from("docs").update({ data: u.data }).eq("id", u.id).select("id,kind,owner,target,data").single();
    const { data: row, error } = await q;
    if (error) { failed(error, u.id); continue; }
    putRow(row);
  }
  for (const id of deletes) {
    const { error } = await sb.from("docs").delete().eq("id", id);
    if (error) failed(error, id);
    else { meta.delete(id); snap.delete(id); }
  }
  rebuild();
}

let errorFn = null;
export function onError(fn) { errorFn = fn; }
async function failed(error, id) {
  console.warn("save failed", id, error);
  errorFn?.(friendly(error));
  // put back what the server has
  const { data } = await sb.from("docs").select("id,kind,owner,target,data").eq("id", id).maybeSingle();
  if (data) putRow(data); else dropRow(id);
  rebuild();
}
function friendly(e) {
  const msg = String(e?.message || e || "");
  if (/reserved/.test(msg)) return "That page address is reserved. Try another!";
  if (/docs_handle_idx|duplicate key/.test(msg)) return "That page address is taken. Try another!";
  if (/add you first/.test(msg)) return "They have to add you first.";
  if (/only takes messages from friends/.test(msg)) return "This person only takes messages from friends. Send them an add first!";
  if (/only the founder/.test(msg)) return "Only the founder can do that.";
  if (/too big/.test(msg)) return "That's too big to save.";
  if (/JWT|sign in/i.test(msg)) return "Please sign in again.";
  return "Couldn't save that. Check your connection and try again.";
}

/** Shared actions on other people's things (props, RSVP, replies, joins, views, plays). */
export async function act(action, id, payload = {}) {
  const { data, error } = await sb.rpc("act", { p_action: action, p_id: id, p_payload: payload });
  if (error) { if (!["view", "play", "video_view"].includes(action)) errorFn?.(friendly(error)); return null; }
  const m = meta.get(id);
  if (m && data) putRow({ id, kind: m.kind, owner: m.owner, target: m.target, data });
  rebuild();
  return data;
}

export function onSave(fn) { subs.add(fn); }
export const storageWorks = () => true;
export const isReady = () => ready;

// ---------- page views (counts are private except the last 24 hours) ----------
const viewSession = (() => {
  try {
    let id = sessionStorage.getItem("t4a-vs");
    if (!id) { id = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem("t4a-vs", id); }
    return id;
  } catch { return Math.random().toString(36).slice(2); }
})();
export function viewPage(pageId) { return sb.rpc("view_page", { p_page: pageId, p_session: viewSession }).then(() => {}, () => {}); }
export function viewPing(pageId) { sb.rpc("view_ping", { p_page: pageId, p_session: viewSession }).then(() => {}, () => {}); }
export async function views24(pageId) {
  const { data, error } = await sb.rpc("views_24h", { p_page: pageId });
  return error ? null : data;
}
export async function myViewStats() {
  const { data, error } = await sb.rpc("my_view_stats");
  return error ? null : data;
}

// ---------- Apple Music song info (name, artist, 30-second preview) ----------
const appleCache = new Map();
export async function appleSong(id) {
  if (!id) return null;
  if (!appleCache.has(id)) {
    appleCache.set(id, sb.rpc("apple_song", { p_id: String(id) }).then(({ data, error }) => (error || !data?.preview ? null : data)).catch(() => null));
  }
  return appleCache.get(id);
}

// ---------- pictures ----------
/** Uploads a picture (from shrinkImage) and gives back its web address. */
export async function uploadImage(dataUrl, folder = "pics") {
  if (!myId) throw new Error("Sign in first.");
  const [head, b64] = String(dataUrl).split(",");
  const type = (head.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
  const bin = atob(b64 || "");
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type });
  const path = `${myId}/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
  const { error } = await sb.storage.from("pics").upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
  if (error) throw new Error("Couldn't upload that pic. Try a smaller one.");
  return PICS_URL + path;
}

// ---------- people ----------
export const users = () => Object.values(db.users);
export const user = (id) => db.users[id] || null;
export const byHandle = (h) => users().find((u) => (u.handle || "").toLowerCase() === String(h || "").toLowerCase()) || null;
export const me = () => (myId ? db.users[myId] || null : null);
export const myAuthId = () => myId;

/** Pat: whoever made the first page. */
export function founder() {
  return users().filter((u) => u.kind !== "mascot" && u.id !== MASCOT_ID).sort((a, b) => (a.joined || 0) - (b.joined || 0))[0] || null;
}

export function friendsOf(id) {
  return (db.friends[id] || []).map(user).filter(Boolean);
}
export function areFriends(a, b) {
  return (db.friends[a] || []).includes(b);
}
export function isBlocked(byId, whoId) {
  return db.blocks.some((x) => x.from === byId && x.who === whoId);
}
export function block(whoId) {
  const m = me();
  if (!m || isBlocked(m.id, whoId)) return;
  db.blocks.push({ id: `bk:${m.id}:${whoId}`, from: m.id, who: whoId, ts: Date.now() });
  unfriend(m.id, whoId);
}
export function unblock(whoId) {
  const m = me();
  db.blocks = db.blocks.filter((x) => !(x.from === m?.id && x.who === whoId));
  save();
}

export function makeFriends(a, b) {
  if (!areFriends(a, b)) db.friendships.push({ id: "fr:" + [a, b].sort().join(":"), a, b, ts: Date.now() });
  const m = me();
  const other = m?.id === a ? b : m?.id === b ? a : null;
  if (m && other && m.top.length < (m.topCount || TOP_COUNT) && !m.top.includes(other)) m.top.push(other);
  rebuild();
}

export function unfriend(a, b) {
  db.friendships = db.friendships.filter((x) => !((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  const m = me();
  if (m) m.top = m.top.filter((x) => x !== (m.id === a ? b : a));
  save();
}

export function pendingRequest(from, to) {
  return db.requests.find((r) => r.from === from && r.to === to) || null;
}

export function sendRequest(from, to, note = "") {
  if (from === to || areFriends(from, to) || pendingRequest(from, to)) return null;
  const back = pendingRequest(to, from);
  if (back) {
    acceptRequest(back.id);
    return "accepted";
  }
  const r = { id: uid("rq"), from, to, ts: Date.now(), note: String(note).slice(0, 200) };
  db.requests.push(r);
  save();
  return r;
}

export function acceptRequest(id) {
  const r = db.requests.find((x) => x.id === id);
  if (!r) return;
  makeFriends(r.from, r.to);
  db.requests = db.requests.filter((x) => x.id !== id);
  save();
}

export function denyRequest(id) {
  db.requests = db.requests.filter((x) => x.id !== id);
  save();
}

// ---------- comments ----------
export function commentsOn(id, { includeHidden = false } = {}) {
  return db.comments.filter((c) => c.on === id && (includeHidden || c.approved !== false)).sort((a, b) => b.ts - a.ts);
}

export function addComment(on, from, text, sticker = "", graphic = "") {
  const target = user(on);
  const c = {
    id: uid("cm"), on, from, ts: Date.now(),
    text: String(text || "").slice(0, 1000), sticker, graphic,
    approved: target?.approveComments && on !== from ? false : true,
  };
  db.comments.push(c);
  save();
  return c;
}

export function deleteComment(id) {
  db.comments = db.comments.filter((c) => c.id !== id);
  save();
}

// ---------- ratings ----------
export function rate(u, score) {
  const m = me();
  if (!m || !u) return;
  const id = `rt:${u.id}:${m.id}`;
  const x = db.ratings.find((r) => r.id === id);
  if (x) x.score = score; else db.ratings.push({ id, from: m.id, on: u.id, score, ts: Date.now() });
  save();
}

// ---------- generic list helpers ----------
export function add(list, item) {
  const arr = list === "topics" ? db.forums.topics : db[list];
  arr.push(item);
  save();
  return item;
}
export function find(list, id) {
  const arr = list === "topics" ? db.forums.topics : db[list];
  return arr.find((x) => x.id === id) || null;
}
export function remove(list, id) {
  if (list === "topics") db.forums.topics = db.forums.topics.filter((x) => x.id !== id);
  else db[list] = db[list].filter((x) => x.id !== id);
  save();
}

// ---------- accounts ----------
const authMsg = (e) => {
  const m = String(e?.message || "");
  if (/already registered|already exists/i.test(m)) return "There's already a page with that email. Try signing in.";
  if (/Invalid login/i.test(m)) return "That didn't match. Check your email and password.";
  if (/rate limit/i.test(m)) return "Too many tries. Wait a minute and try again.";
  if (/confirm/i.test(m)) return "Check your email to confirm your account, then sign in.";
  if (/password/i.test(m)) return m;
  return m || "Something went wrong. Try again.";
};

/** Makes a new account and page. Returns { error } or { user }. */
export async function signUp(args) {
  busy = true;
  try { return await doSignUp(args); } finally { busy = false; }
}
async function doSignUp({ email, password, profile }) {
  let { data, error } = await sb.auth.signUp({ email, password });
  if (error && /already registered|already exists/i.test(error.message || "")) {
    // they made an account before but the page didn't get made: sign in and finish it
    ({ data, error } = await sb.auth.signInWithPassword({ email, password }));
    if (!error) {
      const { data: row } = await sb.from("docs").select("id").eq("id", data.user.id).maybeSingle();
      if (row) { myId = data.user.id; await fetchAll(); listen(); return { user: me() }; }
    } else return { error: "There's already an account with that email. Try signing in." };
  }
  if (error) return { error: authMsg(error) };
  if (!data.session) return { error: "Check your email to confirm your account, then come back and make your page with the same email and password." };
  myId = data.user.id;
  const isFirst = !founder();
  const f = founder();
  const u = blankUser({ ...profile, id: myId, joined: Date.now(), lastLogin: Date.now() });
  u.lastSeen = Date.now();
  u.top = [f?.id, MASCOT_ID].filter((x) => x && (x === MASCOT_ID ? db.users[MASCOT_ID] : true)).slice(0, TOP_COUNT);
  const { error: e2 } = await sb.from("docs").insert({ id: myId, kind: "user", data: clean("user", u) });
  if (e2) return { error: friendly(e2) + " (Your account is saved, so just pick a different page address and try again.)" };
  if (isFirst && !db.users[MASCOT_ID]) {
    // the very first page (Pat) also sets up Addie, the mascot
    await sb.from("docs").insert({ id: MASCOT_ID, kind: "user", data: clean("user", mascotUser(myId)) });
    await sb.from("docs").insert({ id: "fr:" + [myId, MASCOT_ID].sort().join(":"), kind: "friendship", data: { a: myId, b: MASCOT_ID, ts: Date.now() } });
    u.top = [MASCOT_ID];
    await sb.from("docs").update({ data: clean("user", u) }).eq("id", myId);
  }
  await fetchAll();
  listen();
  return { user: me() };
}

export async function signIn(email, password) {
  busy = true;
  try { return await doSignIn(email, password); } finally { busy = false; }
}
async function doSignIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: authMsg(error) };
  myId = data.user.id;
  await fetchAll();
  listen();
  const m = me();
  if (!m) return { error: "Signed in, but your page is missing. Make a page with this email." , noPage: true };
  m.lastLogin = Date.now();
  save();
  return { user: m };
}

/** Call a database function (used for phone notifications). */
export function rpc(name, args) {
  return sb.rpc(name, args);
}

export async function signOut() {
  busy = true;
  try { await doSignOut(); } finally { busy = false; }
}
async function doSignOut() {
  const m = me();
  if (m) { m.lastLogin = Date.now(); m.lastSeen = 0; save(); await flushing; }
  await sb.auth.signOut();
  myId = null;
  await fetchAll();
}

// ---------- forgot password: we email a 6-digit code, they type it here ----------
export async function sendResetCode(email) {
  const { error } = await sb.auth.resetPasswordForEmail(email);
  return error ? { error: authMsg(error) } : {};
}
export async function resetWithCode(email, code, password) {
  busy = true;
  try {
    const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: "recovery" });
    if (error) return { error: /expired|invalid/i.test(error.message || "") ? "That code didn't work or has expired. Send a new one." : authMsg(error) };
    const { error: e2 } = await sb.auth.updateUser({ password });
    if (e2) return { error: authMsg(e2) };
    myId = data.user.id;
    await fetchAll();
    listen();
    return { user: me() };
  } finally { busy = false; }
}

// ---------- founder tools ----------
export const isFounder = () => !!myId && founder()?.id === myId;
export async function modRemove(id) {
  const { error } = await sb.rpc("mod_remove", { p_id: id });
  if (error) { errorFn?.(friendly(error)); return false; }
  dropRow(id); rebuild(); return true;
}
export async function modRemoveReply(id, list, index) {
  const { error } = await sb.rpc("mod_remove_reply", { p_id: id, p_list: list, p_index: index });
  if (error) { errorFn?.(friendly(error)); return false; }
  const { data } = await sb.from("docs").select("id,kind,owner,target,data").eq("id", id).maybeSingle();
  if (data) putRow(data);
  rebuild(); return true;
}
export async function modBan(userId) {
  const { error } = await sb.rpc("mod_ban", { p_user: userId });
  if (error) { errorFn?.(friendly(error)); return false; }
  await fetchAll(); return true;
}
export async function recentViewers() {
  const { data, error } = await sb.rpc("my_recent_viewers");
  return error ? null : data;
}

export async function deleteMe() {
  const { error } = await sb.rpc("delete_me");
  if (error) return { error: friendly(error) };
  await sb.auth.signOut();
  myId = null;
  await fetchAll();
  return {};
}

export function handleTaken(h) {
  return !!byHandle(h);
}

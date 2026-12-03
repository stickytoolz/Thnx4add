// Phone notifications for people who saved thnx4add to their Home Screen.
// The phone gives us a private "push address"; we save it (only you can see it), and the
// database pings it when you get a comment, an add request, mail or a chat message.
import * as S from "./store.js";

const VAPID = "BJcCqpYZPK_YJeB6H8aD8yptZtdZdNy7MJuLI_eVNGTURDXxC5CaqCu8hHxfKk4R9lunZ_cjzv8NlpfmujlC3bg";
const KINDS_KEY = "t4a.pushKinds";
export const KINDS = [
  ["comment", "💬 Comments on my page"],
  ["request", "💌 Add requests"],
  ["mail", "📬 Mail"],
  ["chatmsg", "💭 Chat messages"],
];

export const standalone = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const permission = () => ("Notification" in window ? Notification.permission : "unsupported");
/** iPhones only allow notifications from the Home Screen app. */
export const canAsk = () => supported() && (standalone() || !isIOS());

let reg = null;
export async function register() {
  if (!("serviceWorker" in navigator)) return;
  try { reg = await navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }); } catch (e) { reg = null; }
  // look for a newer helper whenever the app comes back to the front
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reg?.update().catch(() => {}); });
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data && typeof e.data.goto === "string" && e.data.goto.startsWith("#/")) location.hash = e.data.goto;
  });
  // opening the app clears the red number on the Home Screen icon
  clearBadge();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) clearBadge(); });
}

async function clearBadge() {
  try { await navigator.clearAppBadge?.(); } catch (e) { /* not supported */ }
  try { (reg?.active || (await navigator.serviceWorker.ready).active)?.postMessage({ clearBadge: true }); } catch (e) { /* fine */ }
}

export function kinds() {
  let k = {};
  try { k = JSON.parse(localStorage.getItem(KINDS_KEY) || "{}") || {}; } catch (e) { k = {}; }
  return Object.fromEntries(KINDS.map(([id]) => [id, k[id] !== false]));
}
function setKinds(k) {
  try { localStorage.setItem(KINDS_KEY, JSON.stringify(k)); } catch (e) { /* ignore */ }
}

function keyBytes(b64) {
  const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function getSub(create) {
  // never wait forever: if the helper didn't load, there's no subscription to find
  reg = reg || (await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 3000))]));
  if (!reg) return null;
  let sub = await reg.pushManager.getSubscription();
  if (!sub && create) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID) });
  return sub;
}

export async function isOn() {
  if (!supported() || permission() !== "granted" || !S.me()) return false;
  try { return !!(await getSub(false)); } catch (e) { return false; }
}

async function saveSub(sub, k) {
  const { error } = await S.rpc("push_save", { p_sub: sub.toJSON(), p_kinds: k });
  if (error) throw new Error(error.message);
}

/** Turn on (must be called from a tap). Returns "granted", "denied", "default" or "error". */
export async function enable() {
  if (!supported()) return "unsupported";
  const p = await Notification.requestPermission();
  if (p !== "granted") return p;
  try {
    await saveSub(await getSub(true), kinds());
    return "granted";
  } catch (e) {
    console.error(e);
    return "error";
  }
}

export async function updateKinds(k) {
  setKinds(k);
  const sub = await getSub(false).catch(() => null);
  if (sub) await saveSub(sub, k);
}

/** Turn off on this phone (also used when signing out, so the next person doesn't get your alerts). */
export async function disable({ keepSubscription = false } = {}) {
  if (!supported() || permission() !== "granted") return;
  try {
    const sub = await getSub(false);
    if (!sub) return;
    await S.rpc("push_forget", { p_endpoint: sub.endpoint });
    if (!keepSubscription) await sub.unsubscribe();
  } catch (e) { /* ignore */ }
}

/** After signing in on a phone that already has notifications on, make sure they're yours. */
export async function refresh() {
  if (!S.me() || !supported() || permission() !== "granted") return;
  try {
    const sub = await getSub(false);
    if (sub) await saveSub(sub, kinds());
  } catch (e) { /* ignore */ }
}

/** Close old notifications once the app is open. */
export async function clearShown() {
  try {
    const r = reg || (await navigator.serviceWorker.getRegistration());
    (await r?.getNotifications())?.forEach((n) => n.close());
  } catch (e) { /* ignore */ }
}

/** Ask the server to buzz this person's phones (Settings → Send me a test). */
export function test() {
  return S.rpc("push_test", {});
}

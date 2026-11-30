// Live chat: a little chat box in the corner with your friends who are online now.
// In the demo, the made-up people type back.
import { esc } from "./util.js";
import * as S from "./store.js";
import { pic } from "./ui.js";

let open = null; // id of the friend you're chatting with
let panelOpen = false;
const typing = new Set();

const pairKey = (a, b) => [a, b].sort().join("|");
function thread(a, b) {
  return S.data().chats[pairKey(a, b)] || [];
}

const REPLIES = {
  hi: ["heyyy!!", "hiii :)", "omg hi!!", "sup!!", "hey u!"],
  q: ["idk lol", "hmm good question", "yes!! obviously", "no wayyy", "maybe? lol", "ask me later haha"],
  any: ["lol", "LOL same", "omg", "haha ya", "for real", "ur so funny", "brb", "ok ok", "wait what", "😂😂", "that's so cool!!", "no way!!", "ttyl? gotta go eat"],
};
function replyFor(text) {
  const t = text.toLowerCase();
  const bank = /\b(hi|hey|hello|sup|yo)\b/.test(t) ? REPLIES.hi : t.includes("?") ? REPLIES.q : REPLIES.any;
  return bank[Math.floor(Math.random() * bank.length)];
}

export function onlineFriends(m) {
  return S.friendsOf(m.id).filter((f) => f.onNow && f.kind === "person");
}

function dock() {
  let el = document.getElementById("chat-dock");
  if (!el) {
    el = document.createElement("aside");
    el.id = "chat-dock";
    el.className = "chat-dock";
    el.setAttribute("aria-label", "Chat");
    document.body.appendChild(el);
    el.addEventListener("click", onClick);
    el.addEventListener("submit", onSubmit);
  }
  return el;
}

/** Draws the chat corner (call after every page change). */
export function drawChat() {
  const m = S.me();
  const el = dock();
  if (!m) { el.hidden = true; return; }
  el.hidden = false;
  const online = onlineFriends(m);
  const friend = open ? S.user(open) : null;
  const msgs = friend ? thread(m.id, friend.id) : [];
  // keep whatever you were in the middle of typing when the box redraws
  const prev = el.querySelector(".chat-form input");
  const draft = prev && el.dataset.with === String(open) ? prev.value : "";
  const hadFocus = prev && document.activeElement === prev;
  el.dataset.with = String(open);
  el.innerHTML = `
    ${friend ? `<section class="chat-win" aria-label="Chat with ${esc(friend.name)}">
      <header>${pic(friend, "xs", false)}<b>${esc(friend.name)}</b>${friend.onNow ? `<span class="chat-dot" title="Online now"></span>` : `<span class="tiny">away</span>`}<button class="chat-x" data-chat="close" aria-label="Close chat">✕</button></header>
      <div class="chat-log" aria-live="polite">${msgs.map((x) => `<p class="${x.from === m.id ? "me" : "them"}"><span>${esc(x.text)}</span></p>`).join("") || `<p class="chat-empty tiny">Say hi to ${esc(friend.name)}!</p>`}${typing.has(friend.id) ? `<p class="them typing"><span>${esc(friend.name)} is typing<i>.</i><i>.</i><i>.</i></span></p>` : ""}</div>
      <form class="chat-form"><input name="t" maxlength="300" autocomplete="off" placeholder="Type a message…" aria-label="Message"><button class="btn btn-tiny">Send</button></form>
    </section>` : ""}
    ${panelOpen ? `<section class="chat-list" aria-label="Friends online">
      <header><b>Friends online (${online.length})</b><button class="chat-x" data-chat="panel" aria-label="Close list">✕</button></header>
      <ul>${online.map((f) => `<li><button data-chat-with="${f.id}">${pic(f, "xs", false)}<span>${esc(f.name)}</span><span class="chat-dot"></span></button></li>`).join("") || `<li class="tiny">Nobody's on right now.</li>`}</ul>
    </section>` : ""}
    <button class="chat-tab" data-chat="panel" aria-expanded="${panelOpen}">💬 Chat <b>${online.length}</b> online</button>`;
  const log = el.querySelector(".chat-log");
  if (log) log.scrollTop = log.scrollHeight;
  const input = el.querySelector(".chat-form input");
  if (input && draft) input.value = draft;
  if (input && hadFocus) input.focus();
}

/** Opens a chat with someone (used by the "Chat" button on pages). */
export function chatWith(id) {
  open = id;
  panelOpen = false;
  drawChat();
  document.querySelector("#chat-dock .chat-form input")?.focus();
}

function onClick(e) {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.chatWith) return chatWith(b.dataset.chatWith);
  if (b.dataset.chat === "panel") { panelOpen = !panelOpen; drawChat(); }
  if (b.dataset.chat === "close") { open = null; drawChat(); }
}

function onSubmit(e) {
  e.preventDefault();
  const m = S.me();
  const input = e.target.t;
  const text = input.value.trim();
  if (!m || !open || !text) return;
  const friend = S.user(open);
  S.add("chatmsgs", { id: `ch${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, from: m.id, to: open, text: text.slice(0, 300), ts: Date.now() });
  drawChat();
  document.querySelector("#chat-dock .chat-form input")?.focus();
  if (!S.LIVE && friend && !friend.pw && friend.onNow) {
    const fid = friend.id;
    setTimeout(() => { typing.add(fid); if (open === fid) drawChat(); }, 700);
    setTimeout(() => {
      typing.delete(fid);
      thread(m.id, fid).push({ from: fid, text: replyFor(text), ts: Date.now() });
      S.save();
      drawChat();
    }, 1800 + Math.random() * 1600);
  }
}


// When a friend messages you, pop the chat open (unless you're already chatting with someone else).
S.onRemote((p) => {
  const m = S.me();
  const x = p?.new;
  if (!m || p?.eventType !== "INSERT" || x?.kind !== "chatmsg" || x.data?.to !== m.id) return;
  if (!open) chatWith(x.data.from);
  else drawChat();
});

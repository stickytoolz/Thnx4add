// The "phone notifications" boxes on Home and in Settings.
import * as P from "./push.js";
import { box } from "./ui.js";
import { toast } from "./util.js";

const LATER = "t4a.pushLater";
const later = () => { try { return localStorage.getItem(LATER) === "1"; } catch (e) { return false; } };

/** Home: a friendly nudge, only inside the Home Screen app, until it's on or dismissed. */
export function homeNotifBox() {
  if (!P.canAsk() || !P.standalone() || P.permission() !== "default" || later()) return "";
  return box("📲 Get phone notifications", `<p>Get a buzz when someone comments on your page, wants to add you, sends mail or chats with you.</p>
    <p><button class="btn" data-push="on">🔔 Turn on notifications</button> <button class="link-btn" data-push="later">Not now</button></p>`, "push-box");
}

export function wireHome(root) {
  root.querySelector("[data-push=on]")?.addEventListener("click", async () => {
    const r = await P.enable();
    tell(r);
    root.querySelector(".push-box")?.remove();
  });
  root.querySelector("[data-push=later]")?.addEventListener("click", () => {
    try { localStorage.setItem(LATER, "1"); } catch (e) { /* ignore */ }
    root.querySelector(".push-box")?.remove();
  });
}

function tell(r) {
  if (r === "granted") toast("Notifications are on! 🔔");
  else if (r === "denied") toast("Notifications are blocked. Turn them on in your phone's Settings → Notifications → thnx4add.");
  else if (r === "error") toast("Couldn't turn on notifications. Check your internet and try again.");
}

/** Settings: full controls, or the steps to get there. */
export function settingsNotifBox() {
  let body;
  if (!P.supported()) {
    body = `<p>This phone or browser can't do notifications. On iPhone you need iOS 16.4 or newer.</p>`;
  } else if (P.isIOS() && !P.standalone()) {
    body = `<p>On iPhone, notifications only work from the Home Screen app:</p>
      <ol class="steps">
        <li>Open thnx4add.com in <b>Safari</b>.</li>
        <li>Tap the <b>Share</b> button (square with an arrow ↑). It's at the bottom, or under the <b>⋯</b> button.</li>
        <li>Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>.</li>
        <li>Open <b>thnx4add</b> from your Home Screen, sign in, and come back to <b>Settings</b>.</li>
      </ol>`;
  } else {
    const k = P.kinds();
    body = `<p id="push-status" class="tiny">Checking…</p>
      <p><button class="btn" id="push-toggle" hidden></button> <button class="btn btn-ghost" id="push-test" hidden>Send me a test</button></p>
      <form id="push-kinds" class="form" hidden>
        <p class="tiny">Buzz me for:</p>
        ${P.KINDS.map(([id, label]) => `<label class="check"><input type="checkbox" name="${id}" ${k[id] ? "checked" : ""}> ${label}</label>`).join("")}
      </form>`;
  }
  return box("Phone notifications", body);
}

export async function wireSettings(root) {
  const status = root.querySelector("#push-status");
  const btn = root.querySelector("#push-toggle");
  const form = root.querySelector("#push-kinds");
  const testBtn = root.querySelector("#push-test");
  if (!status) return;
  const show = async () => {
    const on = await P.isOn();
    if (P.permission() === "denied") {
      status.textContent = "Notifications are blocked on this phone. To fix it, open your phone's Settings → Notifications → thnx4add and turn on Allow Notifications.";
      btn.hidden = true; form.hidden = true;
      return;
    }
    status.textContent = on ? "On for this phone. 🔔" : "Off for this phone.";
    btn.hidden = false;
    btn.textContent = on ? "Turn off notifications" : "🔔 Turn on notifications";
    btn.classList.toggle("btn-ghost", on);
    form.hidden = !on;
    testBtn.hidden = !on;
  };
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    if (await P.isOn()) { await P.disable(); toast("Notifications are off for this phone."); }
    else tell(await P.enable());
    btn.disabled = false;
    show();
  });
  testBtn.addEventListener("click", async () => {
    testBtn.disabled = true;
    const { error } = await P.test();
    toast(error ? "Couldn't send a test. Check your internet." : "Test sent! Close the app and it should buzz in a few seconds.");
    setTimeout(() => { testBtn.disabled = false; }, 5000);
  });
  form.addEventListener("change", async () => {
    const k = Object.fromEntries(P.KINDS.map(([id]) => [id, form[id].checked]));
    try { await P.updateKinds(k); toast("Saved!"); } catch (e) { toast("Couldn't save. Check your internet."); }
  });
  show();
}

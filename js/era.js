// 2000s touches: the desktop look on sideways phones, the dense "classic" mode,
// daily horoscopes and the joke "who viewed me" box.
import { seeded, pick, esc } from "./util.js";

const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* fine */ } };

// ---------- sideways phone = desktop layout ----------
// Turn a phone sideways and the site lays out like a computer screen (zoomed to fit),
// the way old desktop sites looked on a phone.
const NORMAL_VIEWPORT = "width=device-width, initial-scale=1";
const DESKTOP_VIEWPORT = "width=1140";
function fitScreen() {
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const phone = Math.min(screen.width, screen.height) <= 540;
  const sideways = Math.abs(window.orientation || 0) === 90 || matchMedia("(orientation: landscape)").matches;
  const want = phone && sideways ? DESKTOP_VIEWPORT : NORMAL_VIEWPORT;
  if (meta.getAttribute("content") !== want) meta.setAttribute("content", want);
  document.documentElement.classList.toggle("sideways-desktop", want === DESKTOP_VIEWPORT);
}

// ---------- classic mode ----------
export const classicOn = () => get("t4a-classic") === "1";
export function setClassic(on) {
  set("t4a-classic", on ? "1" : null);
  document.body.classList.toggle("classic", on);
}

// ---------- horoscopes ----------
const SIGNS = [["Capricorn", "♑", 1, 19], ["Aquarius", "♒", 2, 18], ["Pisces", "♓", 3, 20], ["Aries", "♈", 4, 19], ["Taurus", "♉", 5, 20], ["Gemini", "♊", 6, 20], ["Cancer", "♋", 7, 22], ["Leo", "♌", 8, 22], ["Virgo", "♍", 9, 22], ["Libra", "♎", 10, 22], ["Scorpio", "♏", 11, 21], ["Sagittarius", "♐", 12, 21]];
export function signOf(birthday, fallback = "") {
  if (birthday) {
    const d = new Date(birthday + "T12:00:00");
    if (!isNaN(d)) {
      const m = d.getMonth() + 1, day = d.getDate();
      const i = SIGNS.findIndex(([, , mm, last]) => mm === m && day <= last);
      return SIGNS[i >= 0 ? i : m % 12];
    }
  }
  return SIGNS.find(([n]) => n === fallback) || null;
}

const H_OPEN = ["Today the stars say", "Big energy today:", "Mercury is doing something weird, so", "The moon is in your Top 8, which means", "Your lucky away message says"];
const H_MID = ["someone is about to leave you a comment", "it's a good day to change your layout", "an old friend will send you an add", "your Page Track will get stuck in someone's head", "you should finally post that blog", "a surprise Blast is coming your way", "don't move anyone out of your Top 8 today", "your next photo will be your new main pic"];
const H_END = ["Lucky color: lime.", "Lucky number: 8.", "Avoid drama (or start some).", "Comment back!!", "Wear the glitter.", "Charge your phone."];
export function horoscope(sign) {
  const r = seeded(sign + new Date().toDateString());
  return `${pick(r, H_OPEN)} ${pick(r, H_MID)}. ${pick(r, H_END)}`;
}

// ---------- the joke "who viewed me" box ----------
export function whoViewedBox(views) {
  const r = seeded("wv" + new Date().toDateString());
  const n = Math.max(3, Math.floor(r() * 40) + (views % 7));
  return `<div class="who-viewed">
    <p><b>${n} people</b> viewed your page today!</p>
    <div class="wv-faces" aria-hidden="true">${Array.from({ length: 6 }, () => `<span>?</span>`).join("")}</div>
    <p class="tiny">Want to see who? So does everyone. <b>This box never actually worked</b> on any site, ever. ${esc("¯\\_(ツ)_/¯")}</p>
  </div>`;
}

export function startEra() {
  fitScreen();
  window.addEventListener("orientationchange", () => setTimeout(fitScreen, 120));
  window.addEventListener("resize", fitScreen);
  if (classicOn()) document.body.classList.add("classic");
}

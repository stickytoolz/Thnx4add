// Bring over Pat's page from the old preview (saved on Pat's device only) into Pat's real page.
// Only the founder ever sees this.
import * as S from "./store.js";
import { esc, safeImg } from "./util.js";
import { pic } from "./ui.js";

const OLD_KEY = "t4a-demo-v1";
const DISMISS_KEY = "t4a-import-done";

function oldPage() {
  try {
    if (localStorage.getItem(DISMISS_KEY)) return null;
    const d = JSON.parse(localStorage.getItem(OLD_KEY) || "null");
    if (!d?.users) return null;
    // the page you were last signed in as, or the Pat page you edited
    const u = d.users[d.session?.me] || d.users.u_pat;
    if (!u || u.kind === "mascot") return null;
    return u;
  } catch {
    return null;
  }
}

/** A box for the home page, or "" if there's nothing to bring over. */
export function importBox() {
  const u = oldPage();
  const m = S.me();
  if (!u || !m || S.founder()?.id !== m.id) return ""; // just for Pat
  const preview = { ...u, id: "old-preview", avatar: safeImg(u.avatar) };
  return `<section class="box import-box"><header class="box-head"><h2>📦 Bring over your page from the preview?</h2></header><div class="box-body">
    <div class="feat">${pic(preview, "md", false)}<div><b>${esc(u.name)}</b><p class="tiny">We found the page you made in the preview on this device. Copy its pic, words, layout and song into your real page? (Friends and comments from the made-up people can't come along.)</p>
    <div class="btn-row"><button class="btn btn-small" data-act="import">Bring it over</button><button class="btn btn-small btn-ghost" data-act="noimport">No thanks</button></div></div></div>
  </div></section>`;
}

/** Copies the old page into the signed-in page. */
export async function runImport(toast) {
  const u = oldPage();
  const m = S.me();
  if (!u || !m || S.founder()?.id !== m.id) return;
  const keep = ["name", "headline", "pronouns", "city", "region", "mood", "moodFace", "status", "statusTs", "interests", "details", "schools", "work", "aboutMe", "wantToMeet", "sparkleCursor", "autoplayOff", "ratingOff", "approveComments", "private"];
  keep.forEach((k) => { if (u[k] !== undefined && u[k] !== "") m[k] = JSON.parse(JSON.stringify(u[k])); });
  if (u.track && !u.track.file) m.track = { ...u.track, by: u.track.by === u.name ? m.name : u.track.by };
  if (u.theme) {
    const t = JSON.parse(JSON.stringify(u.theme));
    if (/^data:image\//.test(t.bgImage || "")) {
      try { t.bgImage = await S.uploadImage(t.bgImage, "backgrounds"); } catch { t.bgImage = ""; }
    }
    m.theme = t;
  }
  if (/^data:image\/(png|jpe?g|webp|gif);/.test(u.avatar || "")) {
    try { m.avatar = await S.uploadImage(u.avatar, "avatars"); } catch { toast?.("Couldn't bring over the pic, but everything else came."); }
  }
  if (u.band && m.band) m.band = { ...m.band, ...JSON.parse(JSON.stringify({ act: u.band.act, genre: u.band.genre, label: u.band.label, members: u.band.members, shows: u.band.shows, jokes: u.band.jokes })) };
  S.save();
  try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* fine */ }
  toast?.("Your page came over! 🎉");
}

export function dismissImport() {
  try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* fine */ }
}

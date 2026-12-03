// Optional strong-language filter: hides swear words and slurs with ★ when the viewer has it on
// (it's on by default; Settings can turn it off). Matching is whole-word and ignores repeated letters.
const WORDS = [
  "fuck", "fucking", "fucker", "motherfucker", "shit", "bullshit", "bitch", "bitches", "asshole", "bastard", "dick", "dickhead",
  "pussy", "cunt", "cock", "whore", "slut", "twat", "wanker", "prick", "douche", "douchebag",
  "nigger", "nigga", "faggot", "fag", "retard", "retarded", "tranny", "spic", "chink", "kike", "wetback", "dyke", "gook",
];
const RE = new RegExp(`\\b(${WORDS.map((w) => w.split("").map((c) => `${c}+`).join("")).join("|")})(s|es|ed|ing)?\\b`, "gi");
let on = true;
export const setTame = (v) => { on = v !== false; };
export function tame(text) {
  if (!on) return text;
  return String(text).replace(RE, (m) => m[0] + "★".repeat(Math.max(1, m.length - 1)));
}

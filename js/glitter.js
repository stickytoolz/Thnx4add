// "Picture comments": sparkly, twinkling greeting graphics drawn by our own code
// (animated SVG), so every glitter graphic on the site is original.
import { seeded } from "./util.js";

const svgUri = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

// id, words, two glitter colors, shape behind the words, little icon
export const GRAPHICS = [
  { id: "g_thnx", text: "thnx 4 the add!", a: "#ff2e88", b: "#ffd1ea", shape: "bubble", icon: "+" },
  { id: "g_hi", text: "HiiiI!!", a: "#7a3cff", b: "#e3d4ff", shape: "star", icon: "✦" },
  { id: "g_friday", text: "Happy Friday!", a: "#ff8a00", b: "#ffe2a8", shape: "banner", icon: "☀" },
  { id: "g_weekend", text: "Have a great weekend", a: "#18a6d6", b: "#c9f3ff", shape: "banner", icon: "♪" },
  { id: "g_miss", text: "Miss u!", a: "#e0215a", b: "#ffc9d8", shape: "heart", icon: "♥" },
  { id: "g_love", text: "luv ur page", a: "#d21f8f", b: "#ffd6f0", shape: "heart", icon: "♥" },
  { id: "g_bday", text: "Happy B-day!!", a: "#22c55e", b: "#d4ffe1", shape: "star", icon: "★" },
  { id: "g_morning", text: "Good Morning", a: "#ffb000", b: "#fff1c2", shape: "sun", icon: "☀" },
  { id: "g_night", text: "Good Night", a: "#5a5ad6", b: "#d8d8ff", shape: "moon", icon: "☾" },
  { id: "g_top8", text: "ur in my Top 7", a: "#c6ff3d", b: "#f2ffd0", shape: "bubble", icon: "7" },
  { id: "g_cb", text: "Comment back!", a: "#ff2e88", b: "#ffe0ef", shape: "banner", icon: "✎" },
  { id: "g_rawr", text: "RAWR!", a: "#39ffb0", b: "#d9fff0", shape: "star", icon: "✖" },
  { id: "g_bff", text: "BFF 4 ever", a: "#ff4fd8", b: "#ffe0f8", shape: "heart", icon: "♥" },
  { id: "g_party", text: "PARTY!!", a: "#ffe14a", b: "#fff8cc", shape: "star", icon: "✸" },
  { id: "g_hugs", text: "hugs!!", a: "#ff7a9a", b: "#ffe3ea", shape: "bubble", icon: "♥" },
  { id: "g_think", text: "thinking of u", a: "#9a6bff", b: "#ece3ff", shape: "moon", icon: "✦" },
];

function shapePath(shape) {
  switch (shape) {
    case "heart": return `<path d="M120 114C60 82 22 58 22 34 22 16 36 6 56 6c20 0 40 10 64 30 24-20 44-30 64-30 20 0 34 10 34 28 0 24-38 48-98 80z"/>`;
    case "star": return `<path transform="translate(24 1) scale(.8)" d="M120 4l20 34 38-8-18 34 30 26-38 6 2 38-34-20-34 20 2-38-38-6 30-26-18-34 38 8z"/>`;
    case "sun": return `<circle cx="120" cy="60" r="44"/><g stroke-width="6" stroke-linecap="round">${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<line x1="${120 + Math.cos(a) * 50}" y1="${60 + Math.sin(a) * 50}" x2="${120 + Math.cos(a) * 58}" y2="${60 + Math.sin(a) * 58}"/>`; }).join("")}</g>`;
    case "moon": return `<path d="M150 14a50 50 0 1 0 22 86 42 42 0 1 1-22-86z"/>`;
    case "banner": return `<path d="M8 30h224l-14 30 14 30H8l14-30z"/>`;
    default: return `<rect x="10" y="14" width="220" height="80" rx="40"/><path d="M60 92l-6 22 26-22z"/>`;
  }
}

const cache = new Map();

/** The picture as an image address, ready for <img src>. */
export function glitterSrc(id) {
  if (cache.has(id)) return cache.get(id);
  const g = GRAPHICS.find((x) => x.id === id);
  if (!g) return "";
  const r = seeded("gl" + id);
  // tiny glitter specks that twinkle at different speeds
  let specks = "";
  for (let i = 0; i < 46; i++) {
    const x = (r() * 236).toFixed(1), y = (r() * 116).toFixed(1), s = (0.8 + r() * 1.8).toFixed(1), d = (0.6 + r() * 1.4).toFixed(2), b = (r() * 1.5).toFixed(2);
    specks += `<circle cx="${x}" cy="${y}" r="${s}" fill="#fff"><animate attributeName="opacity" values="0;1;0" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></circle>`;
  }
  let stars = "";
  for (let i = 0; i < 5; i++) {
    const x = 12 + r() * 216, y = 8 + r() * 100, d = (1 + r()).toFixed(2), b = (r() * 2).toFixed(2);
    stars += `<path d="M${x} ${y - 7}l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#fff"><animate attributeName="opacity" values="0;1;0" dur="${d}s" begin="${b}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="rotate" values="0 ${x} ${y};90 ${x} ${y}" dur="${d}s" begin="${b}s" repeatCount="indefinite"/></path>`;
  }
  const size = g.text.length > 16 ? 19 : g.text.length > 11 ? 23 : 28;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" width="240" height="120">
<defs>
  <pattern id="gl" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="${g.a}"/><rect width="3" height="3" fill="${g.b}" opacity=".7"><animate attributeName="opacity" values=".2;.9;.2" dur="1.3s" repeatCount="indefinite"/></rect><rect x="3" y="3" width="3" height="3" fill="#fff" opacity=".5"><animate attributeName="opacity" values=".9;.2;.9" dur="1.1s" repeatCount="indefinite"/></rect></pattern>
  <linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs>
<g fill="url(#gl)" stroke="#1a0b2e" stroke-width="4" stroke-linejoin="round">${shapePath(g.shape)}</g>
<rect x="-80" y="0" width="60" height="120" fill="url(#sh)" transform="skewX(-20)"><animate attributeName="x" values="-80;300" dur="2.4s" repeatCount="indefinite"/></rect>
<text x="120" y="${66 + size / 4}" text-anchor="middle" font-family="Arial Black, Impact, sans-serif" font-weight="900" font-size="${size}" fill="#fff" stroke="#1a0b2e" stroke-width="5" paint-order="stroke" letter-spacing="0.5">${g.text.replace(/[<>&]/g, "")}</text>
<text x="224" y="26" text-anchor="middle" font-size="22" fill="#fff" stroke="#1a0b2e" stroke-width="3" paint-order="stroke">${g.icon}</text>
${specks}${stars}
</svg>`;
  const src = svgUri(svg);
  cache.set(id, src);
  return src;
}

export function glitterImg(id) {
  const g = GRAPHICS.find((x) => x.id === id);
  return g ? `<img class="glitter-pic" src="${glitterSrc(id)}" alt="${g.text.replace(/[<>&"]/g, "")} (glitter picture)" width="240" height="120" loading="lazy">` : "";
}

// All pictures in the demo are drawn here from code, so every image is original.
import { seeded, pick } from "./util.js";

const svgUri = (svg) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

const SKIN = ["#ffd9c0", "#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#5c3a21"];
const HAIR = ["#1b1b1b", "#4a2c17", "#b5651d", "#e8c15c", "#ff4fa3", "#7a3cff", "#18c8d6", "#d8d8d8"];
const BG = [["#ff7ac6", "#ffd36e"], ["#7af0ff", "#7a5cff"], ["#b6ff3b", "#18c8d6"], ["#ffb36e", "#ff4f6d"], ["#c9a7ff", "#ff9ee0"], ["#2b2b44", "#5a2a7a"]];

/** A cartoon avatar, different for every seed. */
export function avatar(seed) {
  const r = seeded("av" + seed);
  const [b1, b2] = pick(r, BG);
  const skin = pick(r, SKIN);
  const hair = pick(r, HAIR);
  const style = Math.floor(r() * 5);
  const eyes = Math.floor(r() * 4);
  const mouth = Math.floor(r() * 4);
  const extra = Math.floor(r() * 5);
  const hairShapes = [
    `<path d="M30 58c0-26 16-38 34-38s34 12 34 38c-8-14-20-20-34-20s-26 6-34 20z" fill="${hair}"/>`,
    `<path d="M26 66c-2-30 14-48 38-48s40 18 38 48c-4-6-6-20-12-24-10 6-36 6-52 0-6 4-8 18-12 24z" fill="${hair}"/>`,
    `<path d="M28 60c2-26 18-40 36-40 22 0 36 14 36 40l-10-4-4-12-10 8-12-12-12 12-10-8-4 12z" fill="${hair}"/>`,
    `<path d="M24 90c-6-44 8-72 40-72s46 28 40 72c-4-10-6-40-12-44-14 8-42 8-56 0-6 4-8 34-12 44z" fill="${hair}"/>`,
    `<path d="M40 30l6-16 8 14 10-18 8 18 10-14 4 18c4 6 6 14 6 24-10-12-24-16-34-16s-24 4-34 16c0-10 6-20 16-26z" fill="${hair}"/>`,
  ];
  const eyeShapes = [
    `<circle cx="52" cy="70" r="4" fill="#222"/><circle cx="76" cy="70" r="4" fill="#222"/>`,
    `<path d="M46 70q6-6 12 0M70 70q6-6 12 0" stroke="#222" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    `<rect x="42" y="63" width="18" height="12" rx="3" fill="#111"/><rect x="68" y="63" width="18" height="12" rx="3" fill="#111"/><path d="M60 68h8" stroke="#111" stroke-width="3"/>`,
    `<circle cx="52" cy="70" r="5" fill="#fff"/><circle cx="76" cy="70" r="5" fill="#fff"/><circle cx="53" cy="71" r="2.6" fill="#222"/><circle cx="77" cy="71" r="2.6" fill="#222"/>`,
  ];
  const mouthShapes = [
    `<path d="M54 86q10 8 20 0" stroke="#7a2a2a" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    `<path d="M56 86h16" stroke="#7a2a2a" stroke-width="3" stroke-linecap="round"/>`,
    `<path d="M54 84q10 12 20 0z" fill="#7a2a2a"/>`,
    `<circle cx="64" cy="88" r="4" fill="#7a2a2a"/>`,
  ];
  const extras = [
    "",
    `<circle cx="44" cy="80" r="4" fill="#ff7a9a" opacity=".6"/><circle cx="84" cy="80" r="4" fill="#ff7a9a" opacity=".6"/>`,
    `<path d="M96 30l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill="#fff" opacity=".9"/>`,
    `<path d="M22 40l2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1z" fill="#fff" opacity=".85"/><path d="M104 96l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z" fill="#fff" opacity=".85"/>`,
    `<rect x="40" y="96" width="48" height="10" rx="5" fill="${hair}" opacity=".9"/>`,
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs>
<rect width="128" height="128" fill="url(#g)"/>
<path d="M20 128c4-22 22-32 44-32s40 10 44 32z" fill="${pick(r, ["#222", "#fff", "#ff4fa3", "#3a7bff", "#b6ff3b", "#ffd36e"])}"/>
<rect x="56" y="88" width="16" height="14" fill="${skin}"/>
<ellipse cx="64" cy="70" rx="30" ry="32" fill="${skin}"/>
${hairShapes[style]}${eyeShapes[eyes]}${mouthShapes[mouth]}${extras[extra]}
</svg>`;
  return svgUri(svg);
}

/** A band or group "logo" picture. */
export function badge(seed, text) {
  const r = seeded("bd" + seed);
  const [b1, b2] = pick(r, BG);
  const shape = Math.floor(r() * 3);
  const t = String(text || "").slice(0, 3).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const shapes = [
    `<circle cx="64" cy="64" r="44" fill="none" stroke="#fff" stroke-width="6"/>`,
    `<path d="M64 14l14 34 36 2-28 22 10 36-32-20-32 20 10-36-28-22 36-2z" fill="#fff" opacity=".25"/>`,
    `<path d="M14 100L64 18l50 82z" fill="none" stroke="#fff" stroke-width="6"/>`,
  ];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
<defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${b1}"/><stop offset="1" stop-color="${b2}"/></linearGradient></defs>
<rect width="128" height="128" fill="url(#g)"/>${shapes[shape]}
<text x="64" y="76" text-anchor="middle" font-family="Impact, Arial Black, sans-serif" font-size="34" fill="#fff" stroke="#000" stroke-width="1.5">${t}</text>
</svg>`;
  return svgUri(svg);
}

/** A made-up "photo" for photo albums: skies, sunsets, cities, beaches, concerts. */
export function photo(seed) {
  const r = seeded("ph" + seed);
  const kind = Math.floor(r() * 5);
  const skies = [["#ff9a5a", "#ff4f8b", "#5a2a7a"], ["#7ad7ff", "#b9ecff", "#fff6d6"], ["#0b0b2b", "#2b1a5a", "#7a2a7a"], ["#ffd36e", "#ff9a5a", "#ff6a6a"], ["#1b2b44", "#3a5a8a", "#9ac0e0"]];
  const [s1, s2, s3] = skies[Math.floor(r() * skies.length)];
  let scene = "";
  if (kind === 0) {
    // city skyline
    let x = 0;
    while (x < 200) {
      const w = 10 + r() * 22, h = 30 + r() * 70;
      scene += `<rect x="${x}" y="${150 - h}" width="${w}" height="${h}" fill="#141428"/>`;
      for (let wy = 150 - h + 6; wy < 146; wy += 9) for (let wx = x + 3; wx < x + w - 4; wx += 7) if (r() > 0.55) scene += `<rect x="${wx}" y="${wy}" width="3" height="4" fill="#ffe08a"/>`;
      x += w + 2;
    }
  } else if (kind === 1) {
    // beach
    scene = `<circle cx="${50 + r() * 100}" cy="70" r="20" fill="#fff3a8"/><rect y="95" width="200" height="30" fill="#2a8ad0"/><path d="M0 110q50-8 100 0t100 0v40H0z" fill="#f3d9a0"/>`;
  } else if (kind === 2) {
    // concert crowd
    scene = `<path d="M60 0l-40 150h40zM140 0l40 150h-40z" fill="#fff" opacity=".12"/><rect x="40" y="70" width="120" height="8" fill="#222"/>`;
    for (let i = 0; i < 30; i++) scene += `<circle cx="${r() * 200}" cy="${125 + r() * 20}" r="${8 + r() * 6}" fill="#0a0a14"/>`;
    for (let i = 0; i < 4; i++) scene += `<path d="M${30 + r() * 140} 130l-4 -30" stroke="#0a0a14" stroke-width="5" stroke-linecap="round"/>`;
  } else if (kind === 3) {
    // mountains
    scene = `<path d="M0 150L50 60l40 50 30-40 80 80z" fill="#3a2a5a"/><path d="M0 150l70-50 60 30 70-40v60z" fill="#24193a"/>`;
  } else {
    // party lights
    for (let i = 0; i < 26; i++) scene += `<circle cx="${r() * 200}" cy="${r() * 150}" r="${3 + r() * 12}" fill="${pick(r, ["#ff4fa3", "#b6ff3b", "#7af0ff", "#ffd36e", "#c9a7ff"])}" opacity="${0.3 + r() * 0.6}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">
<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s3}"/><stop offset=".6" stop-color="${s2}"/><stop offset="1" stop-color="${s1}"/></linearGradient></defs>
<rect width="200" height="150" fill="url(#s)"/>${scene}</svg>`;
  return svgUri(svg);
}

/** The thnx4add logo mark: a sticker-style speech bubble with a plus sign. */
export function logoMark(size = 40) {
  return `<svg class="logo-mark" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">
<path d="M10 8h44a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H30l-14 10 2-10h-8a8 8 0 0 1-8-8V16a8 8 0 0 1 8-8z" fill="#ff2e88" stroke="#1a0b2e" stroke-width="3"/>
<path d="M32 17v22M21 28h22" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
<circle cx="52" cy="14" r="5" fill="#c6ff3d" stroke="#1a0b2e" stroke-width="2"/>
</svg>`;
}

/** "Sticker" comments: our own sparkly greeting cards made from CSS, not copied graphics. */
export const STICKERS = [
  { id: "hi", text: "HIII!!", style: "st-pop" },
  { id: "thnx", text: "thnx 4 the add!", style: "st-glitter" },
  { id: "friday", text: "Happy Friday!!", style: "st-sunset" },
  { id: "weekend", text: "Have a rad weekend", style: "st-neon" },
  { id: "miss", text: "miss u!!", style: "st-heart" },
  { id: "bday", text: "HAPPY B-DAY!!!", style: "st-party" },
  { id: "rawr", text: "rawr xD", style: "st-scene" },
  { id: "hbu", text: "wut up?", style: "st-chill" },
  { id: "lol", text: "LOL!!!", style: "st-pop" },
  { id: "bff", text: "BFFs 4 life", style: "st-heart" },
];

export function sticker(id) {
  const s = STICKERS.find((x) => x.id === id);
  return s ? `<span class="sticker ${s.style}">${s.text.replace(/[<>&]/g, "")}</span>` : "";
}

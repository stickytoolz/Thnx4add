// Page layouts. Instead of letting people paste raw code (unsafe), they pick from our own
// presets or tweak colors, fonts, patterns and effects. "Layout codes" are just these
// settings packed into a short text people can share and paste.
import { SCENES } from "./customcode.js";

export const FONTS = {
  rounded: '"Trebuchet MS", "Segoe UI", system-ui, sans-serif',
  clean: 'system-ui, "Segoe UI", Roboto, Arial, sans-serif',
  type: '"Courier New", Courier, monospace',
  serif: 'Georgia, "Times New Roman", serif',
  comic: '"Comic Sans MS", "Comic Neue", "Chalkboard SE", cursive',
  impact: 'Impact, "Arial Black", sans-serif',
  pixel: '"Lucida Console", Monaco, monospace',
};

export const PATTERNS = {
  none: () => "none",
  dots: (c) => `radial-gradient(${c} 2px, transparent 2.5px) 0 0 / 18px 18px`,
  checker: (c) => `conic-gradient(${c} 25%, transparent 0 50%, ${c} 0 75%, transparent 0) 0 0 / 40px 40px`,
  stripes: (c) => `repeating-linear-gradient(45deg, ${c} 0 12px, transparent 12px 28px)`,
  grid: (c) => `linear-gradient(${c} 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, ${c} 1px, transparent 1px) 0 0 / 24px 24px`,
  stars: (c) => `radial-gradient(${c} 1.5px, transparent 2px) 0 0 / 34px 34px, radial-gradient(${c} 1px, transparent 1.5px) 17px 17px / 34px 34px`,
  zigzag: (c) => `linear-gradient(135deg, ${c} 25%, transparent 25%) -12px 0 / 24px 24px, linear-gradient(225deg, ${c} 25%, transparent 25%) -12px 0 / 24px 24px`,
  plaid: (c) => `repeating-linear-gradient(0deg, ${c} 0 6px, transparent 6px 30px), repeating-linear-gradient(90deg, ${c} 0 6px, transparent 6px 30px)`,
};

export const BORDERS = ["solid", "dashed", "dotted", "double", "glow", "none"];
export const EFFECTS = ["none", "sparkle", "rainbow", "glow", "shadow"];

const base = {
  bg: "#fff3fb", pattern: "dots", patternColor: "#ffc4e6", panel: "#ffffff", panelAlpha: 92, text: "#2a1838",
  heading: "#ff2e88", link: "#7a3cff", accent: "#c6ff3d", font: "rounded", headFont: "rounded",
  border: "solid", radius: 14, effect: "none", banner: "#ff2e88",
};

export const PRESETS = {
  bubblegum: { name: "Bubblegum", ...base },
  midnight: { name: "Midnight Emo", bg: "#0c0a12", pattern: "stripes", patternColor: "#1c1726", panel: "#15121d", panelAlpha: 94, text: "#e8e2f0", heading: "#ff3355", link: "#ff8fa3", accent: "#ff3355", font: "clean", headFont: "type", border: "dashed", radius: 0, effect: "shadow", banner: "#2a0a14" },
  skate: { name: "Skate Shop", bg: "#2d3a2b", pattern: "checker", patternColor: "#253023", panel: "#f4efe0", panelAlpha: 96, text: "#1c1c1c", heading: "#d84a1b", link: "#1b6bd8", accent: "#ffd23d", font: "clean", headFont: "impact", border: "solid", radius: 4, effect: "none", banner: "#d84a1b" },
  rave: { name: "Neon Rave", bg: "#07041a", pattern: "grid", patternColor: "#1c0f4a", panel: "#120b33", panelAlpha: 88, text: "#f2f0ff", heading: "#39ffb0", link: "#ff4fd8", accent: "#39ffb0", font: "clean", headFont: "pixel", border: "glow", radius: 10, effect: "glow", banner: "#5a10ff" },
  glitter: { name: "Glitter Grrl", bg: "#ffd6ef", pattern: "stars", patternColor: "#ffffff", panel: "#fff7fd", panelAlpha: 90, text: "#4a1a40", heading: "#d21f8f", link: "#9a1fd2", accent: "#ffe14a", font: "comic", headFont: "comic", border: "dotted", radius: 22, effect: "sparkle", banner: "#ff7ac6" },
  ocean: { name: "Beach Day", bg: "#bff0ff", pattern: "zigzag", patternColor: "#a3e4f7", panel: "#ffffff", panelAlpha: 90, text: "#123040", heading: "#0a7ac0", link: "#e06a00", accent: "#ffcf5a", font: "rounded", headFont: "rounded", border: "solid", radius: 18, effect: "none", banner: "#18a6d6" },
  rainbow: { name: "Rainbow Brain", bg: "#fffbe6", pattern: "plaid", patternColor: "#ffe9a8", panel: "#ffffff", panelAlpha: 94, text: "#2a2a2a", heading: "#e0215a", link: "#2161e0", accent: "#22c55e", font: "rounded", headFont: "impact", border: "double", radius: 8, effect: "rainbow", banner: "#ff7a1a" },
  library: { name: "Old Library", bg: "#3b2a1e", pattern: "none", patternColor: "#000000", panel: "#f5ead2", panelAlpha: 97, text: "#2b1d12", heading: "#7a2a12", link: "#245a3a", accent: "#c9a14a", font: "serif", headFont: "serif", border: "double", radius: 2, effect: "none", banner: "#5a3a22" },
  plain: { name: "Plain Page", bg: "#f2f2f5", pattern: "none", patternColor: "#000000", panel: "#ffffff", panelAlpha: 100, text: "#222222", heading: "#333366", link: "#2f5bd8", accent: "#2f5bd8", font: "clean", headFont: "clean", border: "solid", radius: 8, effect: "none", banner: "#5a5a7a" },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Cleans up theme settings so only allowed values get through. */
export function cleanTheme(t) {
  const d = PRESETS.bubblegum;
  const out = {};
  for (const k of ["bg", "patternColor", "panel", "text", "heading", "link", "accent", "banner"]) out[k] = HEX.test(t?.[k]) ? t[k] : d[k];
  out.pattern = PATTERNS[t?.pattern] ? t.pattern : d.pattern;
  out.font = FONTS[t?.font] ? t.font : d.font;
  out.headFont = FONTS[t?.headFont] ? t.headFont : d.headFont;
  out.border = BORDERS.includes(t?.border) ? t.border : d.border;
  out.effect = EFFECTS.includes(t?.effect) ? t.effect : d.effect;
  out.radius = Math.max(0, Math.min(30, Number(t?.radius) || 0));
  out.panelAlpha = Math.max(40, Math.min(100, Number(t?.panelAlpha) || 90));
  out.bgImage = /^data:image\/(png|jpe?g|webp|gif);/i.test(t?.bgImage || "") ? t.bgImage : "";
  out.preset = PRESETS[t?.preset] ? t.preset : "";
  out.scene = SCENES[t?.scene] ? t.scene : "none";
  out.code = typeof t?.code === "string" ? t.code.slice(0, 8000) : "";
  return out;
}

function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha / 100})`;
}

/** Turns theme settings into CSS variables on the profile wrapper. */
export function applyTheme(el, theme) {
  const t = cleanTheme(theme);
  const s = el.style;
  s.setProperty("--p-bg", t.bg);
  s.setProperty("--p-pattern", t.bgImage ? `url("${t.bgImage}") center / cover fixed` : PATTERNS[t.pattern](t.patternColor));
  s.setProperty("--p-panel", rgba(t.panel, t.panelAlpha));
  s.setProperty("--p-text", t.text);
  s.setProperty("--p-heading", t.heading);
  s.setProperty("--p-link", t.link);
  s.setProperty("--p-accent", t.accent);
  s.setProperty("--p-banner", t.banner);
  s.setProperty("--p-font", FONTS[t.font]);
  s.setProperty("--p-head-font", FONTS[t.headFont]);
  s.setProperty("--p-radius", t.radius + "px");
  el.dataset.border = t.border;
  el.dataset.effect = t.effect;
}

export function themeToCode(theme) {
  const t = cleanTheme(theme);
  delete t.bgImage; // pictures are too big for a code
  return "T4A-" + btoa(unescape(encodeURIComponent(JSON.stringify(t))));
}

export function codeToTheme(code) {
  const raw = String(code || "").trim().replace(/^T4T?A-/, "");
  try {
    return cleanTheme(JSON.parse(decodeURIComponent(escape(atob(raw)))));
  } catch {
    return null;
  }
}

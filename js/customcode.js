// "HTML backgrounds" and custom layout code, the old-school way, made safe.
//
// People can paste things like:
//   <body bgcolor="#000" background="https://example.com/stars.gif">
//   <style> body { background: url(https://example.com/bg.gif) repeat; } .box { border: 3px dashed hotpink; } </style>
//   or plain CSS.
//
// We keep only styling that changes how the page LOOKS. Anything that could run code, load other
// pages, cover the site's buttons, or trick people (scripts, iframes, forms, position tricks,
// @import, url() to anything but an https picture or an uploaded picture) is thrown away.
// Every rule is locked inside the owner's page so it can't touch the rest of the site.

// The parts of a page people are allowed to style, and what they're called in pasted code.
export const TARGETS = {
  "page": ".profile",
  "body": ".profile",
  "html": ".profile",
  ".box": ".box",
  ".box-head": ".box-head",
  ".box-body": ".box-body",
  "h1": "h1", "h2": "h2", "h3": "h3", "p": "p", "a": "a", "a:hover": "a:hover",
  "table": "table", "th": "th", "td": "td", "img": "img",
  ".banner": ".banner", ".name": ".p-name", ".headline": ".p-headline", ".mood": ".p-mood",
  ".pic": ".pic", ".top8": ".top-grid", ".person": ".person",
  ".comment": ".comment", ".comments": ".comments", ".wall": ".wall",
  ".player": ".player", ".blurb": ".blurb", ".sticker": ".sticker",
};

// Property families people may change. "border" covers border-top-width, border-radius, etc.
const OK_PREFIXES = ["background", "color", "opacity", "font", "letter-spacing", "word-spacing", "line-height",
  "text-align", "text-decoration", "text-transform", "text-shadow", "border", "outline", "box-shadow", "padding",
  "filter", "cursor", "list-style", "animation"];
const URL_OK = /^(background|border-image|list-style-image|cursor)/;
const okProp = (p) => OK_PREFIXES.some((x) => p === x || p.startsWith(x + "-"));

const OK_FONTS = /^[\w\s,"'-]+$/;
const MAX_LEN = 8000;

/** Pulls the CSS out of whatever was pasted (style tags, old body attributes, or plain CSS). */
export function extractCss(input) {
  let text = String(input || "").slice(0, MAX_LEN);
  let css = "";
  // old-school <body bgcolor=... background=... text=... link=...>
  const bodyTag = text.match(/<body\b[^>]*>/i);
  if (bodyTag) {
    const attr = (n) => (bodyTag[0].match(new RegExp(`\\b${n}\\s*=\\s*["']?([^"'\\s>]+)`, "i")) || [])[1];
    const rules = [];
    if (attr("bgcolor")) rules.push(`background-color: ${attr("bgcolor")}`);
    if (attr("background")) rules.push(`background-image: url("${attr("background")}")`);
    if (attr("text")) rules.push(`color: ${attr("text")}`);
    if (rules.length) css += `body { ${rules.join("; ")} }\n`;
    if (attr("link")) css += `a { color: ${attr("link")} }\n`;
  }
  const styles = [...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  if (styles.length) css += styles.join("\n");
  else if (!/<[a-z]/i.test(text)) css += text; // plain CSS was pasted
  return css.replace(/<!--|-->/g, "");
}

function okUrl(u) {
  const s = u.trim().replace(/^["']|["']$/g, "");
  if (/^https:\/\/[^\s"'()<>\\]+$/i.test(s)) return s;
  if (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(s)) return s;
  return null;
}

/** Cleans one CSS value; returns null if anything about it is unsafe. */
function cleanValue(prop, value) {
  let v = String(value).trim();
  if (!v || v.length > 600) return null;
  if (/expression|javascript:|vbscript:|@import|behavior|-moz-binding|\\|<|>/i.test(v)) return null;
  // check every url(...) — only https pictures or uploaded pictures
  if (/url\(/i.test(v) && !URL_OK.test(prop)) return null;
  let bad = false;
  v = v.replace(/url\(\s*([^)]*)\)/gi, (_, u) => {
    const ok = okUrl(u);
    if (!ok) bad = true;
    return `url("${ok}")`;
  });
  if (bad) return null;
  if (prop.startsWith("animation") && !/^(t4a-[a-z]+|[\d.]+m?s|infinite|linear|ease(-in|-out|-in-out)?|alternate|normal|reverse|none|running|paused|auto|forwards|backwards|both|replace|\d+|\s|,)+$/i.test(v)) return null;
  if (prop === "font-family" && !OK_FONTS.test(v)) return null;
  return v;
}

/** Maps a pasted selector to the matching part of the page; returns null if we don't know it. */
function mapSelector(sel, scope) {
  const parts = sel.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    // allow "body", ".box h2", ".comment a", "table td", etc., two levels at most
    const bits = p.split(/\s+/);
    if (bits.length > 2) return null;
    const mapped = bits.map((b) => TARGETS[b]);
    if (mapped.some((x) => !x)) return null;
    const joined = mapped.join(" ");
    out.push(joined.startsWith(".profile") ? scope + joined.slice(".profile".length) : `${scope} ${joined}`);
  }
  return out.join(", ");
}

/**
 * Turns pasted code into safe CSS locked to one page. Returns { css, kept, dropped }.
 * `scope` is a selector for the owner's page wrapper, e.g. `.profile[data-owner="u_x"]`.
 */
export function cleanCustomCode(input, scope) {
  const css = extractCss(input);
  const kept = [];
  let dropped = 0;
  let sheet;
  try {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(css.replace(/@import[^;]*;?/gi, ""));
  } catch {
    return { css: "", kept: [], dropped: 1 };
  }
  for (const rule of sheet.cssRules) {
    if (!(rule instanceof CSSStyleRule)) { dropped++; continue; }
    const sel = mapSelector(rule.selectorText, scope);
    if (!sel) { dropped++; continue; }
    const decls = [];
    for (let i = 0; i < rule.style.length; i++) {
      const prop = rule.style[i];
      if (!okProp(prop)) { dropped++; continue; }
      const val = cleanValue(prop, rule.style.getPropertyValue(prop));
      if (val === null) { dropped++; continue; }
      decls.push(`${prop}: ${val}${rule.style.getPropertyPriority(prop) ? " !important" : ""}`);
    }
    if (decls.length) kept.push(`${sel} { ${decls.join("; ")} }`);
  }
  return { css: kept.join("\n"), kept, dropped };
}

// Pasted page CSS goes into one shared stylesheet the browser builds for us (no inline <style> needed).
const sheet = typeof CSSStyleSheet !== "undefined" ? new CSSStyleSheet() : null;
if (sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

export function applyCustomCode(code, scope) {
  if (!sheet) return { kept: [], dropped: 0 };
  const res = cleanCustomCode(code, scope);
  sheet.replaceSync(res.css);
  return res;
}

export function clearCustomCode() {
  sheet?.replaceSync("");
}

// ---------- Our own animated "HTML backgrounds" ----------
// Each one is a few layers of CSS drawn and animated by the browser. Original designs.
export const SCENES = {
  none: { name: "None" },
  starfield: { name: "Starfield" },
  clouds: { name: "Drifting Clouds" },
  glitter: { name: "Glitter Rain" },
  hearts: { name: "Floating Hearts" },
  bubbles: { name: "Bubbles" },
  grid: { name: "Retro Grid" },
  snow: { name: "Snow Day" },
  lava: { name: "Lava Blobs" },
  code: { name: "Falling Code" },
};

/** Builds the moving background layer for a page. */
export function sceneHtml(name) {
  if (!SCENES[name] || name === "none") return "";
  const n = { starfield: 40, glitter: 36, hearts: 14, bubbles: 16, snow: 40, lava: 6, code: 18, clouds: 6, grid: 0 }[name] || 0;
  let bits = "";
  for (let i = 0; i < n; i++) bits += `<i class="s${i % 12}"></i>`;
  return `<div class="scene scene-${name}" aria-hidden="true">${bits}</div>`;
}

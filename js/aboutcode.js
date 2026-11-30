// About Me "code": people can decorate their About Me with simple HTML the way they did in
// 2006 (colors, big text, scrolling text, blinking, glitter text, pictures, YouTube videos).
// Everything is rebuilt from scratch through an allow-list, so no scripts, no tricks, and
// nothing that can cover the site's own buttons.
import { parseMusicLink, embedHtml } from "./musiclinks.js";

const BLOCK = new Set(["p", "div", "center", "h1", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "hr", "table", "tr", "td", "th", "tbody"]);
const INLINE = new Set(["b", "strong", "i", "em", "u", "s", "strike", "small", "big", "sup", "sub", "span", "font", "br", "a", "img", "marquee", "blink", "glitter", "rainbow", "sparkle"]);
const DROP = new Set(["script", "style", "noscript", "template", "object", "embed", "svg", "math", "textarea", "select", "button", "input", "form", "title", "head", "link", "meta", "base", "frame", "frameset", "video", "audio", "canvas"]);
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\(\s*[\d.\s,%]+\))$/i;
const FONT_FACES = { arial: "Arial, sans-serif", verdana: "Verdana, sans-serif", tahoma: "Tahoma, sans-serif", georgia: "Georgia, serif", times: '"Times New Roman", serif', courier: '"Courier New", monospace', comic: '"Comic Sans MS", "Comic Neue", cursive', impact: "Impact, sans-serif", trebuchet: '"Trebuchet MS", sans-serif' };
const SIZES = { 1: "0.7em", 2: "0.85em", 3: "1em", 4: "1.2em", 5: "1.5em", 6: "2em", 7: "2.6em" };
const MAX_NODES = 1500;

function faceFor(v) {
  const k = String(v || "").toLowerCase();
  return Object.entries(FONT_FACES).find(([name]) => k.includes(name))?.[1] || "";
}

/** Copies the few look-only style rules we allow, using the browser's style object (no raw CSS). */
function copyStyle(from, to) {
  const raw = from.getAttribute("style") || "";
  raw.split(";").forEach((rule) => {
    const i = rule.indexOf(":");
    if (i < 0) return;
    const k = rule.slice(0, i).trim().toLowerCase(), v = rule.slice(i + 1).trim().replace(/!important/gi, "");
    if (/url\(|expression|javascript|@/i.test(v) || v.length > 60) return;
    if ((k === "color" || k === "background-color" || k === "background") && COLOR.test(v)) to.style.setProperty(k === "background" ? "background-color" : k, v);
    else if (k === "font-size" && /^\d{1,2}(\.\d)?(px|pt|em|%)$/.test(v)) {
      const n = parseFloat(v), unit = v.replace(/[\d.]/g, "");
      const px = unit === "em" ? n * 16 : unit === "%" ? n * 0.16 : unit === "pt" ? n * 1.33 : n;
      to.style.fontSize = Math.max(9, Math.min(48, px)) + "px";
    } else if (k === "font-weight" && /^(bold|normal|[1-9]00)$/.test(v)) to.style.fontWeight = v;
    else if (k === "font-style" && /^(italic|normal)$/.test(v)) to.style.fontStyle = v;
    else if (k === "text-align" && /^(left|right|center)$/.test(v)) to.style.textAlign = v;
    else if (k === "text-decoration" && /^(underline|line-through|none)$/.test(v)) to.style.textDecoration = v;
    else if (k === "font-family" && faceFor(v)) to.style.fontFamily = faceFor(v);
    else if (k === "letter-spacing" && /^\d{1,2}px$/.test(v)) to.style.letterSpacing = Math.min(10, parseInt(v)) + "px";
  });
}

function youtubeBlock(url) {
  const r = parseMusicLink(url);
  if (r.error || r.service !== "youtube") return null;
  const t = document.createElement("template");
  t.innerHTML = embedHtml({ embed: r.embed, name: "Video" }, "Video").trim();
  const el = t.content.firstElementChild;
  el?.classList.add("about-video");
  el?.querySelector("iframe")?.setAttribute("height", "240");
  return el;
}

let count = 0;
function clean(node, out) {
  for (const n of [...node.childNodes]) {
    if (++count > MAX_NODES) return;
    if (n.nodeType === 3) {
      // plain text: keep line breaks, and turn a YouTube link on its own line into a video
      n.nodeValue.split(/(\n)/).forEach((part, idx) => {
        if (part === "\n") {
          // a line break right after a block (like <center>) is already a new line
          const prev = out.lastChild;
          if (idx === 1 && !n.nodeValue.slice(0, n.nodeValue.indexOf("\n")).trim() && prev?.nodeType === 1 && /^(DIV|P|H[1-4]|UL|OL|BLOCKQUOTE|HR|TABLE)$/.test(prev.tagName)) return;
          return out.appendChild(document.createElement("br"));
        }
        const yt = part.trim().match(/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\/\S+$/i);
        const v = yt && youtubeBlock(part.trim());
        out.appendChild(v || document.createTextNode(part));
      });
      continue;
    }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName.toLowerCase();
    if (tag === "iframe") { const v = youtubeBlock(n.getAttribute("src") || ""); if (v) out.appendChild(v); continue; }
    if (DROP.has(tag)) continue; // scripts, styles and other code: thrown away completely
    if (!BLOCK.has(tag) && !INLINE.has(tag)) { clean(n, out); continue; } // unknown tag: keep its text only
    let el;
    if (tag === "marquee") {
      el = document.createElement("div");
      el.className = "ac-marquee";
      const dir = (n.getAttribute("direction") || "").toLowerCase();
      if (dir === "right") el.classList.add("rev");
      if ((n.getAttribute("behavior") || "").toLowerCase() === "alternate") el.classList.add("alt");
      const inner = document.createElement("span");
      el.appendChild(inner);
      clean(n, inner);
      out.appendChild(el);
      continue;
    }
    if (tag === "blink" || tag === "glitter" || tag === "rainbow" || tag === "sparkle") {
      el = document.createElement("span");
      el.className = "ac-" + tag;
    } else if (tag === "font") {
      el = document.createElement("span");
      const c = n.getAttribute("color");
      if (c && COLOR.test(c)) el.style.color = c;
      const sz = SIZES[String(n.getAttribute("size") || "").replace("+", "")];
      if (sz) el.style.fontSize = sz;
      const f = faceFor(n.getAttribute("face"));
      if (f) el.style.fontFamily = f;
    } else if (tag === "center") {
      el = document.createElement("div");
      el.style.textAlign = "center";
    } else if (tag === "a") {
      const href = n.getAttribute("href") || "";
      el = document.createElement("a");
      if (/^https:\/\//i.test(href)) {
        el.href = href;
        el.target = "_blank";
        el.rel = "noopener noreferrer nofollow ugc";
      } else if (/^#\/[\w./-]*$/.test(href)) el.href = href;
    } else if (tag === "img") {
      const src = n.getAttribute("src") || "";
      if (!/^https:\/\/[^\s"'<>]+$/i.test(src)) continue;
      el = document.createElement("img");
      el.src = src;
      el.alt = (n.getAttribute("alt") || "").slice(0, 100);
      el.loading = "lazy";
      el.referrerPolicy = "no-referrer";
      el.className = "ac-img";
      out.appendChild(el);
      continue;
    } else {
      el = document.createElement(tag === "strike" ? "s" : tag === "big" ? "span" : tag);
      if (tag === "big") el.style.fontSize = "1.25em";
    }
    const align = n.getAttribute("align");
    if (align && /^(left|right|center)$/i.test(align)) el.style.textAlign = align.toLowerCase();
    copyStyle(n, el);
    if (tag !== "br" && tag !== "hr") clean(n, el);
    out.appendChild(el);
  }
}

/** Fills `box` with the cleaned-up About Me. `text` is whatever the person typed. */
export function renderAboutCode(box, text) {
  box.textContent = "";
  // event attributes (onclick=…) are defused before the browser even reads the code
  const safe = String(text || "").slice(0, 20000).replace(/\son[a-z]+\s*=/gi, " data-x=");
  const doc = new DOMParser().parseFromString(`<body>${safe}</body>`, "text/html");
  count = 0;
  const frag = document.createDocumentFragment();
  clean(doc.body, frag);
  box.appendChild(frag);
}

/** Little code snippets for the "add some flair" buttons on the edit page. */
export const SNIPPETS = [
  ["Glitter text", "<glitter>your text</glitter>"],
  ["Rainbow text", "<rainbow>your text</rainbow>"],
  ["Scrolling text", "<marquee>your text scrolls by</marquee>"],
  ["Blinking", "<blink>LOOK AT ME</blink>"],
  ["Big & colored", '<font size="6" color="hotpink">BIG PINK</font>'],
  ["Centered", "<center>in the middle</center>"],
  ["Bold", "<b>bold</b>"],
  ["Picture", '<img src="https://…your picture link…">'],
  ["YouTube video", "https://www.youtube.com/watch?v=…"],
];

// ---------- sparkle cursor ----------
let sparkleOff = null;
/** Little sparkles follow the mouse on someone's page (if they turned it on). */
export function sparkleCursor(area) {
  stopSparkles();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let last = 0;
  const onMove = (e) => {
    const now = performance.now();
    if (now - last < 40) return;
    last = now;
    const s = document.createElement("span");
    s.className = "cursor-sparkle";
    s.textContent = ["✦", "✧", "★", "·", "✶"][Math.floor(Math.random() * 5)];
    s.style.left = e.clientX + "px";
    s.style.top = e.clientY + "px";
    s.style.color = ["#ff2e88", "#c6ff3d", "#ffe14a", "#7af0ff", "#fff"][Math.floor(Math.random() * 5)];
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 800);
  };
  area.addEventListener("pointermove", onMove);
  sparkleOff = () => area.removeEventListener("pointermove", onMove);
}
export function stopSparkles() {
  sparkleOff?.();
  sparkleOff = null;
  document.querySelectorAll(".cursor-sparkle").forEach((s) => s.remove());
}

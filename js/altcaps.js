// "aLt CaPs": a little checkbox under every place you can type. Tick it and your text
// turns into alternating caps as you type, the way everyone wrote in 2006.
// Skipped on fields where it would break things: passwords, emails, page addresses,
// links, codes and search boxes.

const SKIP_TYPES = new Set(["password", "email", "url", "search", "number", "date", "datetime-local", "time", "month", "week", "color", "range", "file", "hidden", "checkbox", "radio", "submit", "button", "reset", "tel"]);

/** "hello world" -> "hElLo WoRlD" (only letters count, so spaces don't break the rhythm). */
export function altCaps(text) {
  let n = 0;
  return [...String(text)].map((ch) => {
    const lo = ch.toLowerCase(), up = ch.toUpperCase();
    if (lo === up) return ch;
    return n++ % 2 ? up : lo;
  }).join("");
}

function wanted(el) {
  if (el.dataset.altcaps || el.closest(".altwrap")) return false;
  if (el.disabled || el.readOnly || el.hidden) return false;
  if (el.tagName === "INPUT" && SKIP_TYPES.has((el.getAttribute("type") || "text").toLowerCase())) return false;
  if (el.getAttribute("spellcheck") === "false") return false; // links, codes, page addresses
  if (el.closest("[role=search]") || el.name === "q") return false;
  return true;
}

function apply(el) {
  const a = el.selectionStart, b = el.selectionEnd;
  const v = altCaps(el.value);
  if (v === el.value) return;
  el.value = v; // same length, so the cursor can go right back where it was
  try { el.setSelectionRange(a, b); } catch { /* some fields don't have a cursor */ }
}

let count = 0;
function enhance(el) {
  el.dataset.altcaps = "1";
  const wrap = document.createElement("span");
  wrap.className = "altwrap";
  el.parentNode.insertBefore(wrap, el);
  wrap.appendChild(el);
  const id = `altcaps-${++count}`;
  const lab = document.createElement("label");
  lab.className = "altcaps";
  lab.htmlFor = id;
  lab.innerHTML = `<input type="checkbox" id="${id}"> <span>aLt CaPs</span>`;
  wrap.appendChild(lab);
  const box = lab.querySelector("input");
  box.addEventListener("change", () => {
    wrap.classList.toggle("on", box.checked);
    if (box.checked) apply(el);
    el.focus();
  });
  el.addEventListener("input", (e) => {
    if (box.checked && !e.isComposing) apply(el);
  });
}

function scan(root) {
  if (!root.querySelectorAll) return;
  root.querySelectorAll("input, textarea").forEach((el) => wanted(el) && enhance(el));
}

/** Watches the page and adds the checkbox to every typing box, including ones added later. */
export function startAltCaps(root = document.body) {
  scan(root);
  new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach(scan))).observe(root, { childList: true, subtree: true });
}

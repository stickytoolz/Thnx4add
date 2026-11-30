// Games: two little originals with high-score lists.
//  • Sparkle Catch: move the speech bubble, catch sparkles and hearts, dodge the lag bolts.
//  • Top 8 Memory: flip cards to match your friends' pics in as few moves as you can.
import { esc, ago, num, toast } from "../util.js";
import * as S from "../store.js";
import { box, empty, nameLink, picOf } from "../ui.js";
import { render } from "../app.js";

const GAMES = {
  catch: { name: "Sparkle Catch", icon: "✨", blurb: "Catch the sparkles and hearts. Dodge the lag bolts. 3 lives.", higher: true, unit: "points" },
  memory: { name: "Top 8 Memory", icon: "🃏", blurb: "Match the pairs of friends in as few moves as you can.", higher: false, unit: "moves" },
};

function scores(id) {
  const d = S.data();
  d.scores = d.scores || {};
  return (d.scores[id] = d.scores[id] || []);
}
function best(id) {
  const g = GAMES[id];
  return scores(id).slice().sort((a, b) => (g.higher ? b.score - a.score : a.score - b.score)).slice(0, 10);
}
function addScore(id, score) {
  const m = S.me();
  if (!m) return toast(`You got ${score} ${GAMES[id].unit}! Sign in to save high scores.`);
  scores(id).push({ by: m.id, score, ts: Date.now() });
  S.save();
  const rank = best(id).findIndex((x) => x.by === m.id && x.score === score) + 1;
  toast(rank ? `${score} ${GAMES[id].unit}! You're #${rank} on the high scores!` : `${score} ${GAMES[id].unit}! Nice try.`);
}
const table = (id) => {
  const list = best(id);
  return list.length ? `<ol class="hiscores">${list.map((x) => `<li><span>${nameLink(S.user(x.by))}</span><b>${num(x.score)}</b><span class="tiny">${ago(x.ts)}</span></li>`).join("")}</ol>` : empty("No scores yet.");
};

let stopGame = null;
/** Stops a running game (called whenever you leave the page). */
export function stopGames() { stopGame?.(); stopGame = null; }
const rerenderIfHere = () => { if (location.hash.startsWith("#/games")) render(); };

export function gamesPage(root, [id]) {
  stopGame?.();
  stopGame = null;
  if (!id || !GAMES[id]) {
    root.innerHTML = `<div class="page">
      <h1 class="page-title">Games</h1><p class="lead">Quick games made just for thnx4add. Beat your friends' high scores!</p>
      <div class="cols-2">${Object.entries(GAMES).map(([k, g]) => box(`${g.icon} ${g.name}`, `<p>${g.blurb}</p><p><a class="btn" href="#/games/${k}">Play</a></p><h3>High scores</h3>${table(k)}`)).join("")}</div>
    </div>`;
    return;
  }
  const g = GAMES[id];
  root.innerHTML = `<div class="page">
    <p class="crumbs"><a href="#/games">← All games</a></p>
    <h1 class="page-title">${g.icon} ${esc(g.name)}</h1>
    <div class="cols-2 wide-left">
      ${box("Play", `<div id="game" class="game-${id}"></div>`)}
      <div>${box("How to play", `<p>${g.blurb}</p>${id === "catch" ? `<p class="tiny">Move with your mouse, finger, or the ← → arrow keys.</p>` : ""}`)}${box("High scores", table(id))}</div>
    </div></div>`;
  const el = root.querySelector("#game");
  stopGame = id === "catch" ? sparkleCatch(el) : memory(el);
}

// ---------- little sound effects ----------
let actx = null;
function bleep(freq, len = 0.08, type = "square") {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), gn = actx.createGain();
    o.type = type; o.frequency.value = freq;
    gn.gain.setValueAtTime(0.05, actx.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + len);
    o.connect(gn).connect(actx.destination);
    o.start(); o.stop(actx.currentTime + len + 0.02);
  } catch { /* quiet is fine */ }
}

// ---------- Sparkle Catch ----------
function sparkleCatch(el) {
  el.innerHTML = `<div class="game-hud"><span>Score: <b data-s>0</b></span><span>Lives: <b data-l>♥♥♥</b></span></div>
    <canvas class="game-canvas" width="480" height="360" aria-label="Sparkle Catch game"></canvas>
    <div class="game-over" hidden><p class="go-title">Ready?</p><button class="btn" data-act="start">Start</button></div>`;
  const cv = el.querySelector("canvas"), c = cv.getContext("2d");
  const W = 480, H = 360;
  const over = el.querySelector(".game-over"), title = over.querySelector(".go-title");
  over.hidden = false;
  let x = W / 2, items = [], score = 0, lives = 3, t = 0, raf = 0, running = false, keys = {};
  const hud = () => { el.querySelector("[data-s]").textContent = score; el.querySelector("[data-l]").textContent = "♥".repeat(lives) || "–"; };
  const toX = (clientX) => { const r = cv.getBoundingClientRect(); x = Math.max(30, Math.min(W - 30, ((clientX - r.left) / r.width) * W)); };
  cv.addEventListener("pointermove", (e) => toX(e.clientX));
  cv.addEventListener("pointerdown", (e) => toX(e.clientX));
  const kd = (e) => { if (["ArrowLeft", "ArrowRight"].includes(e.key)) { keys[e.key] = true; if (running) e.preventDefault(); } };
  const ku = (e) => (keys[e.key] = false);
  window.addEventListener("keydown", kd);
  window.addEventListener("keyup", ku);

  function spawn() {
    const r = Math.random();
    const kind = r < 0.16 + Math.min(0.14, t / 9000) ? "bolt" : r < 0.3 ? "heart" : "spark";
    items.push({ kind, x: 20 + Math.random() * (W - 40), y: -20, v: 1.6 + Math.random() * 1.2 + t / 1400, spin: Math.random() * 6 });
  }
  function drawBubble() {
    c.save();
    c.translate(x, H - 34);
    c.fillStyle = "#ff2e88"; c.strokeStyle = "#1a0b2e"; c.lineWidth = 4;
    c.beginPath(); c.roundRect(-30, -20, 60, 34, 10); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-10, 14); c.lineTo(-16, 26); c.lineTo(2, 14); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#fff"; c.fillRect(-3, -14, 6, 22); c.fillRect(-11, -6, 22, 6);
    c.restore();
  }
  function frame() {
    t++;
    if (keys.ArrowLeft) x = Math.max(30, x - 7);
    if (keys.ArrowRight) x = Math.min(W - 30, x + 7);
    if (t % Math.max(14, 34 - Math.floor(t / 300)) === 0) spawn();
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1a0b2e"); g.addColorStop(1, "#3a1660");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(255,255,255,.35)";
    for (let i = 0; i < 30; i++) c.fillRect((i * 97 + t * 0.2) % W, (i * 53) % H, 2, 2);
    c.textAlign = "center"; c.textBaseline = "middle"; c.font = "26px system-ui, sans-serif";
    items.forEach((it) => {
      it.y += it.v; it.spin += 0.1;
      c.save(); c.translate(it.x, it.y);
      if (it.kind === "spark") { c.rotate(it.spin); c.fillStyle = "#c6ff3d"; c.fillText("✦", 0, 0); }
      else if (it.kind === "heart") { c.fillStyle = "#ff2e88"; c.fillText("♥", 0, 0); }
      else { c.fillStyle = "#ffe14a"; c.fillText("⚡", 0, 0); }
      c.restore();
      if (it.y > H - 58 && it.y < H - 14 && Math.abs(it.x - x) < 36 && !it.hit) {
        it.hit = true;
        if (it.kind === "bolt") { lives--; bleep(120, 0.25, "sawtooth"); }
        else { score += it.kind === "heart" ? 25 : 10; bleep(it.kind === "heart" ? 880 : 660); }
        hud();
      }
    });
    items = items.filter((it) => !it.hit && it.y < H + 30);
    drawBubble();
    if (lives <= 0) return end();
    raf = requestAnimationFrame(frame);
  }
  function start() {
    items = []; score = 0; lives = 3; t = 0; running = true; over.hidden = true; hud();
    raf = requestAnimationFrame(frame);
  }
  function end() {
    running = false;
    cancelAnimationFrame(raf);
    title.textContent = `Game over! ${score} points`;
    over.querySelector("[data-act=start]").textContent = "Play again";
    over.hidden = false;
    addScore("catch", score);
    setTimeout(rerenderIfHere, 1200);
  }
  over.querySelector("[data-act=start]").addEventListener("click", start);
  // first frame so the board isn't blank
  c.fillStyle = "#1a0b2e"; c.fillRect(0, 0, W, H); drawBubble();
  return () => { cancelAnimationFrame(raf); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); };
}

// ---------- Top 8 Memory ----------
function memory(el) {
  const m = S.me();
  let people = m ? m.top.map(S.user).filter(Boolean) : [];
  if (people.length < 8) people = [...people, ...S.users().filter((u) => u.kind !== "mascot" && !people.includes(u))].slice(0, 8);
  people = people.slice(0, 8);
  let cards = [...people, ...people].map((u, i) => ({ u, k: i })).sort(() => Math.random() - 0.5);
  let flipped = [], matched = new Set(), moves = 0, lock = false;
  const draw = () => {
    el.innerHTML = `<div class="game-hud"><span>Moves: <b>${moves}</b></span><span>Pairs: <b>${matched.size}/8</b></span></div>
      <div class="mem-grid">${cards.map((cd, i) => { const up = flipped.includes(i) || matched.has(cd.u.id); return `<button class="mem-card ${up ? "up" : ""} ${matched.has(cd.u.id) ? "done" : ""}" data-i="${i}" aria-label="${up ? esc(cd.u.name) : "Hidden card"}" ${matched.has(cd.u.id) ? "disabled" : ""}>${up ? `<img src="${picOf(cd.u)}" alt=""><span>${esc(cd.u.name)}</span>` : `<span class="mem-back">+</span>`}</button>`; }).join("")}</div>`;
    el.querySelectorAll(".mem-card").forEach((b) => b.addEventListener("click", () => flip(Number(b.dataset.i))));
  };
  function flip(i) {
    if (lock || flipped.includes(i) || matched.has(cards[i].u.id)) return;
    flipped.push(i);
    bleep(520, 0.05);
    if (flipped.length === 2) {
      moves++;
      const [a, b] = flipped;
      if (cards[a].u.id === cards[b].u.id) {
        matched.add(cards[a].u.id);
        flipped = [];
        bleep(880, 0.12);
        if (matched.size === 8) { draw(); addScore("memory", moves); setTimeout(rerenderIfHere, 1500); return; }
      } else {
        lock = true;
        setTimeout(() => { flipped = []; lock = false; draw(); }, 800);
      }
    }
    draw();
  }
  draw();
  return () => {};
}

// Real songs, the legal way: people paste a link (or embed code) from a music service, and
// that service's own official player shows up on the page. The service handles the licensing.
// We only accept exact, known player addresses, and we never download or copy the music.

const ID = /^[A-Za-z0-9_-]{1,64}$/;

// What a visitor WITHOUT any account on that service will hear.
export const SERVICES = {
  spotify: { name: "Spotify", note: "Visitors hear a 30-second preview, no account needed (full song only for logged-in Spotify Premium users). No ads." },
  apple: { name: "Apple Music", note: "Visitors hear a 30-second preview, no account needed (full song only for Apple Music subscribers). No ads." },
  youtube: { name: "YouTube", note: "Visitors hear the full song, no account needed. Some videos play an ad first; that's up to whoever uploaded it." },
  soundcloud: { name: "SoundCloud", note: "Visitors hear the full song, no account needed (a few songs are subscriber-only and play as a short preview)." },
  bandcamp: { name: "Bandcamp", note: "Visitors hear the full song, no account needed, if the artist allows streaming. No ads." },
};

function asUrl(s) {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:" ? u : null;
  } catch {
    return null;
  }
}

/** If someone pasted a whole embed code, pull out the player address and height. */
function fromEmbedCode(text) {
  const src = (text.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i) || [])[1];
  if (!src) return null;
  const h = Number((text.match(/\bheight\s*=\s*["']?(\d+)/i) || [])[1]) || 0;
  return { src: src.replace(/&amp;/g, "&"), height: h };
}

/**
 * Turns a pasted link into an official player. Returns
 * { service, embed, height, link } or { error } with a friendly message.
 */
export function parseMusicLink(input) {
  let text = String(input || "").trim().slice(0, 2000);
  if (!text) return { error: "Paste a song link first." };
  let pastedHeight = 0;
  const code = fromEmbedCode(text);
  if (code) {
    text = code.src;
    pastedHeight = code.height;
  }
  const u = asUrl(text.startsWith("//") ? "https:" + text : text);
  if (!u) return { error: "That doesn't look like a link. Copy the song's Share link and paste it here." };
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);

  // ---- Spotify: open.spotify.com/track/ID (also album, playlist, episode, artist) ----
  if (host === "open.spotify.com" || host === "play.spotify.com") {
    const p = parts[0]?.startsWith("intl-") ? parts.slice(1) : parts;
    const at = p[0] === "embed" ? 1 : 0;
    const type = p[at], id = p[at + 1];
    if (!["track", "album", "playlist", "episode", "artist", "show"].includes(type) || !ID.test(id || "")) return { error: "Use a Spotify song link, like open.spotify.com/track/…" };
    return { service: "spotify", embed: `https://open.spotify.com/embed/${type}/${id}`, height: type === "track" || type === "episode" ? 152 : 352, link: `https://open.spotify.com/${type}/${id}` };
  }
  if (host === "spotify.link") return { error: "That's a short Spotify link. Open it, then copy the full link from your browser (it starts with open.spotify.com)." };

  // ---- Apple Music: music.apple.com/us/album/name/123?i=456 ----
  if (host === "music.apple.com" || host === "embed.music.apple.com") {
    const cc = parts[0];
    const type = parts[1];
    if (!/^[a-z]{2}$/i.test(cc || "") || !["album", "song", "playlist", "music-video"].includes(type)) return { error: "Use an Apple Music song link, like music.apple.com/us/album/…" };
    const rest = parts.slice(2).map((x) => encodeURIComponent(decodeURIComponent(x))).join("/");
    const i = u.searchParams.get("i");
    const isSong = type === "song" || (i && /^\d+$/.test(i));
    const q = i && /^\d+$/.test(i) ? `?i=${i}` : "";
    return { service: "apple", embed: `https://embed.music.apple.com/${cc.toLowerCase()}/${type}/${rest}${q}`, height: isSong ? 175 : 450, link: `https://music.apple.com/${cc.toLowerCase()}/${type}/${rest}${q}` };
  }

  // ---- YouTube: watch?v=, youtu.be/, shorts/, embed/, music.youtube.com ----
  if (["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) {
    let id = "";
    if (host === "youtu.be") id = parts[0];
    else if (parts[0] === "watch") id = u.searchParams.get("v");
    else if (["shorts", "embed", "live", "v"].includes(parts[0])) id = parts[1];
    if (!/^[A-Za-z0-9_-]{11}$/.test(id || "")) return { error: "Use a YouTube video link, like youtube.com/watch?v=…" };
    const t = parseInt(u.searchParams.get("t") || u.searchParams.get("start") || "0", 10);
    return { service: "youtube", embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0${t > 0 ? `&start=${t}` : ""}`, height: 200, link: `https://www.youtube.com/watch?v=${id}` };
  }

  // ---- SoundCloud: soundcloud.com/artist/track ----
  if (host === "soundcloud.com" || host === "m.soundcloud.com" || host === "w.soundcloud.com") {
    let target = u;
    if (host === "w.soundcloud.com") {
      target = asUrl(u.searchParams.get("url") || "");
      if (!target) return { error: "That SoundCloud code didn't work. Try the song's normal link instead." };
    }
    const tHost = target.hostname.replace(/^(www|m)\./, "");
    const tp = target.pathname.split("/").filter(Boolean);
    const ok = (tHost === "soundcloud.com" && tp.length >= 2 && tp.length <= 4 && tp.every((x) => /^[\w.-]+$/.test(x))) ||
      (tHost === "api.soundcloud.com" && tp.length === 2 && ["tracks", "playlists"].includes(tp[0]) && /^\d+$/.test(tp[1]));
    if (!ok) return { error: "Use a SoundCloud song link, like soundcloud.com/artist/song" };
    const clean = `https://${tHost}/${tp.join("/")}`;
    return { service: "soundcloud", embed: `https://w.soundcloud.com/player/?url=${encodeURIComponent(clean)}&color=%23ff2e88&auto_play=false&hide_related=true&show_comments=false&show_reposts=false&visual=false`, height: 166, link: tHost === "soundcloud.com" ? clean : "" };
  }

  // ---- Bandcamp: needs the embed code (the plain link doesn't include the player number) ----
  if (host === "bandcamp.com" && parts[0] === "EmbeddedPlayer") {
    const bits = parts.slice(1).join("/").split("/").filter(Boolean);
    const okBits = bits.filter((b) => /^(album|track)=\d+$|^(size=(large|small)|bgcol=[0-9a-f]{6}|linkcol=[0-9a-f]{6}|tracklist=(true|false)|artwork=(small|none|big)|transparent=true)$/i.test(b));
    if (!okBits.some((b) => /^(album|track)=\d+$/.test(b))) return { error: "That Bandcamp code is missing the song number. Copy the whole embed code again." };
    return { service: "bandcamp", embed: `https://bandcamp.com/EmbeddedPlayer/${okBits.join("/")}/`, height: Math.min(470, Math.max(42, pastedHeight || 120)), link: "" };
  }
  if (host.endsWith(".bandcamp.com") || host === "bandcamp.com") {
    return { error: "For Bandcamp, open the song, click Share / Embed, choose a player size, then copy the embed code and paste the whole thing here." };
  }

  return { error: "We can play links from Spotify, Apple Music, YouTube, SoundCloud and Bandcamp. That link is from somewhere else." };
}

const ALLOWED_EMBEDS = /^https:\/\/(open\.spotify\.com\/embed\/|embed\.music\.apple\.com\/|www\.youtube-nocookie\.com\/embed\/|w\.soundcloud\.com\/player\/\?|bandcamp\.com\/EmbeddedPlayer\/)/;

/** The Apple Music song number from a link (music.apple.com/…?i=123 or …/song/name/123). */
export function appleSongId(link) {
  try {
    const u = new URL(String(link || ""));
    if (!/(^|\.)music\.apple\.com$/.test(u.hostname)) return "";
    const i = u.searchParams.get("i");
    if (i && /^\d{1,15}$/.test(i)) return i;
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts[1] === "song" && /^\d{1,15}$/.test(parts[parts.length - 1])) return parts[parts.length - 1];
  } catch { /* not a link */ }
  return "";
}

/** The official player for a saved song link. Re-checks the address every time. */
export function embedHtml(track, label = "Page Track") {
  const again = parseMusicLink(track?.embed || "");
  if (again.error || !ALLOWED_EMBEDS.test(again.embed)) return "";
  const svc = SERVICES[again.service];
  const h = again.service === "bandcamp" ? Math.min(470, Math.max(42, Number(track.height) || again.height)) : again.height;
  const title = String(track.name || `${svc.name} player`).replace(/[<>&"]/g, "");
  const clean = (t) => String(t || "").replace(/[<>&"]/g, "");
  const marquee = `♪ ${clean(label).toUpperCase()} ♪${track?.name && track.name !== label ? " " + clean(track.name) + " ♪" : ""}`;
  return `<div class="embed-track svc-${again.service}">
    <div class="lcd lcd-strip"><canvas class="lcd-screen" data-marquee="1" data-title="${marquee}" data-by="via ${clean(svc.name)}" aria-hidden="true"></canvas></div>
    <span class="sr-only">${clean(label)} via ${clean(svc.name)}</span>
    <iframe src="${again.embed.replace(/"/g, "&quot;")}" height="${h}" title="${title}" loading="lazy"
      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
      referrerpolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"></iframe>
  </div>`;
}

# thnx4add
A 2000s-style social page site ("Bringing back OG social media"). Live at thnx4add.com.

## How it works
- Static site (GitHub Pages), no build step. Data lives in **Supabase** (project in `js/config.js`).
- `supabase/setup.sql` creates everything: one `docs` table with Row Level Security, the `act()` function for shared actions (props, RSVPs, replies, views, plays), `delete_me()`, the new-page trigger (everyone gets Pat + Addie), realtime, and the `pics` storage bucket. Paste it into Supabase → SQL Editor → Run (safe to re-run).
- `js/store.js` keeps a local copy of everything, sends your changes to Supabase, and receives other people's changes live.
- The first page ever made is the founder (Pat). Pat's page should use the address `pat`.
- `js/vendor/supabase-2.119.0.js` is the official Supabase browser library (MIT).

Run locally: `python3 -m http.server 8771` from this folder, then open http://localhost:8771/

See LEGAL-NOTES.md for how it stays original.

## Music
- `#/music` is the Music hub: Bands / Artists / DJs tabs, genres, a featured act, Top Songs, top acts today, new acts and shows.
- Music pages (bands, solo artists, DJs) get a big playlist player: back/play/skip, a time bar, track list with plays, and "add to my page".
- Every player has a dot-matrix screen (`js/lcd.js`, our own 5x7 font) that scrolls the song name and shows live bars from the actual sound (`levels()` in `js/tunes.js`).

## aLt CaPs
`js/altcaps.js` adds an "aLt CaPs" checkbox under every typing box (not passwords, emails, page addresses, links, codes or search). Ticked, it turns text into alternating caps as you type.

## Community & era features
- Sideways phones get the desktop layout (`js/era.js` widens the viewport); Classic mode (footer/settings) makes pages dense, 2006-style.
- Blinking "Online Now!", daily horoscope, joke "who viewed me" box on Home.
- Glitter picture comments (`js/glitter.js`, animated SVG made by code), About Me code with safe cleaning + sparkle cursor (`js/aboutcode.js`).
- Videos (`js/videos.js`): YouTube links or code-made demo clips. Comedy and Film hubs with comedian/filmmaker pages.
- Live chat dock (`js/chat.js`), send-a-page-to-a-friend, invites (pretend), mail folders (Inbox/Saved/Sent/Trash), friend sorting & paging.
- Page ratings, Top 7 + badges, surveys in Blasts (`js/drama.js`).
- Forums, Classifieds, Schools (`js/pages/community.js`) and two original games (`js/pages/games.js`).

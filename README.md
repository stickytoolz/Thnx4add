# Thnx4Add (demo)
A clickable demo of a 2000s-style social page site. Everyone in it is made up and nothing leaves the browser (saved in localStorage).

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
- Page ratings, Top 8 drama + badges, surveys in Blasts (`js/drama.js`).
- Forums, Classifieds, Schools (`js/pages/community.js`) and two original games (`js/pages/games.js`).

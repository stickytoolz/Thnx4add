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

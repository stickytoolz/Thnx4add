// Made-up people, bands, posts and comments so the demo feels lived-in.
// Every name here is fictional.
import { PRESETS, DEFAULT_PRESET } from "./themes.js";
import { TRACK_NAMES } from "./tunes.js";

const H = 3600e3, D = 24 * H;

export const MASCOT_ID = "u_addie";
/** Pat started thnx4add, so everyone gets Pat as a friend automatically. */
export const FOUNDER_ID = "u_pat";
/** Everyone has a Top 7. */
export const TOP_COUNT = 7;

export function blankUser(o) {
  return {
    id: o.id, handle: o.handle, name: o.name, kind: o.kind || "person",
    pw: o.pw || "", email: o.email || "",
    pronouns: o.pronouns || "", birthday: o.birthday || "", city: o.city || "", region: o.region || "", country: o.country || "USA",
    headline: o.headline || "", mood: o.mood || "", moodFace: o.moodFace || "🙂",
    status: o.status || "", statusTs: o.statusTs || 0,
    avatar: o.avatar || "", joined: o.joined || Date.now(), lastLogin: o.lastLogin || Date.now(),
    onNow: !!o.onNow, views: o.views || 0, rating: o.rating || { sum: 0, count: 0, by: {} },
    interests: { general: "", music: "", movies: "", tv: "", books: "", heroes: "", ...(o.interests || {}) },
    details: { relationship: "", herefor: [], hometown: "", zodiac: "", smoke: "", drink: "", kids: "", education: "", occupation: "", ...(o.details || {}) },
    schools: o.schools || [], work: o.work || [],
    aboutMe: o.aboutMe || "", wantToMeet: o.wantToMeet || "",
    track: o.track || { seed: o.handle, name: TRACK_NAMES[(o.handle || "").length % TRACK_NAMES.length], by: o.name, file: "" },
    autoplayOff: false,
    theme: o.theme || { ...PRESETS[DEFAULT_PRESET], preset: DEFAULT_PRESET },
    topCount: TOP_COUNT, top: o.top || [],
    private: false, approveComments: false, blocked: [], favorites: [],
    band: o.band || null,
  };
}

const people = [
  ["u_jade", "jadexoxo", "Jade", "she/her", "2003-04-12", "Tampa", "FL", "Happy Friday!!! who's going to the show", "hyper", "😝", "glitter", { music: "pop punk, mall emo, anything you can scream in the car", movies: "Mean Girls, Clueless, Scream", tv: "reality shows, cartoons at 2am", books: "Diary books, manga", heroes: "my mom & my cat Pickles", general: "lip gloss, sidekicks, photo booths, Hot Cheetos" }, "Theater kid turned barista. I collect glitter pens and bad decisions.\n\nIf you don't comment back I WILL notice lol", "People who know every word to the songs I know"],
  ["u_marcus", "marcus_skates", "Marcus", "he/him", "1999-09-03", "Long Beach", "CA", "board. coffee. repeat.", "chill", "😎", "skate", { music: "ska, hip hop, surf rock", movies: "Lords of Dogtown, Back to the Future", tv: "anything with skating", books: "Thrasher, comics", heroes: "anyone who lands it after 100 tries", general: "skating, filming, fixing old cameras" }, "I film skate videos on a camcorder from 2004. Come skate with us Saturday.", "Anyone who can teach me a kickflip that doesn't hurt"],
  ["u_priya", "priya.pixels", "Priya", "she/her", "2001-01-22", "Austin", "TX", "making websites like it's 2006", "creative", "🎨", "rave", { music: "electronic, synthwave, K-pop", movies: "Spirited Away, Hackers", tv: "baking shows", books: "sci-fi, web design books from the library", heroes: "Ada Lovelace", general: "pixel art, coding, bubble tea" }, "I design layouts for fun. Ask me about gradients, I will not stop talking.", "Other people who stay up making things"],
  ["u_dev", "devontheradio", "Devon", "he/him", "1996-06-30", "Atlanta", "GA", "new mix tape dropping soon", "grateful", "🙏", "black", { music: "R&B, soul, hip hop, gospel", movies: "Love & Basketball, Drumline", tv: "game shows", books: "biographies", heroes: "my grandma", general: "DJing, cooking, sneakers" }, "College radio DJ. Send me songs and I'll play them on Thursdays.", "Producers, singers, anybody with a sample to flip"],
  ["u_sky", "skyfallsdown", "Skylar", "they/them", "2002-11-11", "Portland", "OR", "rain on the window and sad songs", "melancholy", "🌧️", "midnight", { music: "emo, shoegaze, anything with a violin", movies: "Donnie Darko, Edward Scissorhands", tv: "old horror shows", books: "poetry", heroes: "every band that ever played a basement", general: "eyeliner, journaling, thrift stores" }, "I write poetry in the back of receipts. Hi.", "People who still burn CDs for their friends"],
  ["u_tina", "tinaturbo", "Tina", "she/her", "1998-02-14", "Chicago", "IL", "I run on iced coffee and spite", "productive", "💪", "classic", { music: "indie rock, 90s alt", movies: "anything with a heist", tv: "crime docs", books: "mysteries", heroes: "nurses", general: "running, puzzles, karaoke" }, "Nurse by day, karaoke queen by night.", "Karaoke partners. Must know duets."],
  ["u_leo", "leo_on_bass", "Leo", "he/him", "2000-07-07", "Nashville", "TN", "bass is the heartbeat", "rockin", "🤘", "library", { music: "jazz, funk, classic rock", movies: "School of Rock, Whiplash", tv: "music docs", books: "music theory", heroes: "session players nobody knows", general: "bass, records, coffee" }, "Bass player for hire. I play in Static Valentine.", "Drummers who show up on time"],
  ["u_mia", "miamoonbeam", "Mia", "she/her", "2004-03-03", "Miami", "FL", "beach then sleep", "sleepy", "😴", "ocean", { music: "reggaeton, pop, beach playlists", movies: "Moana, Lilo & Stitch", tv: "cooking shows", books: "romance", heroes: "lifeguards", general: "surfing, sunsets, mango smoothies" }, "Probably at the beach. Leave a comment I'll see it later.", "People with boats lol"],
  ["u_omar", "omarcodes", "Omar", "he/him", "1997-12-01", "Detroit", "MI", "fixing your computer for free (it's not free)", "nerdy", "🤓", "charcoal", { music: "techno, lo-fi", movies: "The Matrix, WALL-E", tv: "anime", books: "fantasy", heroes: "people who back up their files", general: "PC building, retro games, cars" }, "IT guy. Yes I tried turning it off and on.", "Retro game collectors"],
  ["u_rosa", "rosa_rainbow", "Rosa", "she/they", "2001-05-05", "Albuquerque", "NM", "painted my whole room purple", "artsy", "🌈", "rainbow", { music: "Latin pop, indie folk", movies: "Coco, Frida", tv: "art shows", books: "graphic novels", heroes: "Frida Kahlo", general: "murals, plants, tamales" }, "Muralist. Painting a wall near you soon.", "Folks who want a wall painted"],
  ["u_ben", "benjamin.b", "Ben", "he/him", "1995-08-19", "Boston", "MA", "pizza is a vegetable", "hungry", "🍕", "navy", { music: "punk, folk punk", movies: "Superbad, Hot Fuzz", tv: "sports", books: "history", heroes: "my little brother", general: "hockey, cooking, dad jokes" }, "Teacher. Hockey on weekends.", "People who want to start a pizza club"],
  ["u_kira", "kira.kawaii", "Kira", "she/her", "2005-10-31", "Seattle", "WA", "spooky season is all year", "spooky", "👻", "glitter", { music: "J-pop, Vocaloid, anime openings", movies: "Coraline, Nightmare Before Christmas", tv: "anime", books: "manga", heroes: "my art teacher", general: "drawing, plushies, cosplay" }, "Draws cute things. Takes commissions.", "Cosplay buddies for con season"],
  ["u_sam", "sammy_sunshine", "Sam", "he/they", "2003-06-21", "Denver", "CO", "hiking >>> everything", "outdoorsy", "🏔️", "green", { music: "bluegrass, indie", movies: "Into the Wild", tv: "nature docs", books: "trail guides", heroes: "park rangers", general: "hiking, camping, photos" }, "Trail runner. I'll show you the best sunset spot.", "Hiking crew"],
  ["u_nia", "nia_nextlevel", "Nia", "she/her", "1999-04-04", "Houston", "TX", "promoted!!! celebrating all week", "excited", "🎉", "bubblegum", { music: "R&B, Afrobeats, pop", movies: "Black Panther, Legally Blonde", tv: "makeover shows", books: "self-help (don't judge)", heroes: "Michelle", general: "fashion, brunch, salsa dancing" }, "Marketing girlie. Brunch is my cardio.", "Brunch friends"],
];

const bands = [
  ["u_static", "staticvalentine", "Static Valentine", "Pop Punk", "Unsigned", "Nashville", "TN", "NEW SONG UP!! play it loud", "Four friends, one van, zero sleep. We play fast songs about slow feelings.", "Leo — bass, Jess — vocals, Ray — guitar, Pip — drums"],
  ["u_neon", "neonlullaby", "Neon Lullaby", "Synth Pop", "Indie", "Austin", "TX", "tour dates posted ✨", "Dreamy synth music made in a bedroom, played in a basement.", "Ivy — synths & vocals, Marco — drums"],
  ["u_dust", "dustbunnyband", "Dust Bunny", "Folk Punk", "Unsigned", "Portland", "OR", "acoustic set this weekend", "Banjos, yelling, and friendship.", "Arlo — banjo, Wren — accordion, Toby — washboard"],
  ["u_gloss", "lipglossriot", "Lip Gloss Riot", "Riot Pop", "Indie", "Los Angeles", "CA", "merch restock!!", "Loud, glittery and proud of it.", "Bea — vocals, Coco — guitar, Dani — drums"],
  ["u_juno", "junojewel", "Juno Jewel", "R&B", "Self-released", "Atlanta", "GA", "new single out at midnight 🌙", "Singer-songwriter. I write love songs on a keyboard my aunt gave me.", "Juno — vocals & keys", "artist"],
  ["u_milo", "milokidmusic", "Milo Kid", "Bedroom Pop", "Unsigned", "Minneapolis", "MN", "made this one at 3am", "One guy, one laptop, a lot of reverb.", "Milo — everything", "artist"],
  ["u_djfizz", "djfizzpop", "DJ Fizz Pop", "Electro", "Indie", "Miami", "FL", "Friday mix is UP. turn it up", "Party mixes, mashups and loud sneakers. Book me for your thing.", "Fizz — decks", "dj"],
  ["u_djvelvet", "djvelvetnight", "DJ Velvet Night", "House", "Unsigned", "Chicago", "IL", "late night set tonight", "Deep house for the 2am crowd. Slow builds, big drops.", "Velvet — decks & samples", "dj"],
  ["u_benny", "bennypunchline", "Benny Punchline", "Stand-up", "Unsigned", "Philadelphia", "PA", "open mic tuesday, come heckle (nicely)", "Stand-up comic. Day job: pretzel guy. Night job: making 9 strangers laugh in a bar basement.", "Benny — jokes, Benny's mom — front row", "comedian"],
  ["u_dot", "dotdoessketch", "Dot & The Dots", "Sketch", "Indie", "Columbus", "OH", "new sketch every friday", "Three friends making sketch comedy with one camcorder and zero budget.", "Dot, Rico, and Tam — writing & acting", "comedian"],
  ["u_ava", "avareels", "Ava Reels", "Short films", "Indie", "Savannah", "GA", "my short got into a festival!!!", "I make tiny movies about big feelings. Film student, coffee addict.", "Ava — writer & director, my roommate — sound", "filmmaker"],
  ["u_vhs", "kidvhsfilms", "Kid VHS", "Skate videos", "Unsigned", "San Diego", "CA", "new edit dropping this week", "Skate videos and music videos shot on whatever camera still works.", "Kid VHS — camera & editing", "filmmaker"],
];

const JOKES = {
  u_benny: ["I told my phone I needed a break. Now it's on 1%.", "My Top 7 is just people who owe me money.", "Dial-up taught me patience. Wi-Fi took it back.", "I burned my friend a mix CD. It was the same song 14 times. We're not friends anymore. The song was great though."],
  u_dot: ["Sketch idea: a guy who changes his layout so often his page files a missing person report.", "We tried to film outside but the sun kept stealing scenes.", "Our budget is $12 and a borrowed tripod. Hollywood, call us."],
};

const GLITTER_IDS = ["g_thnx", "g_hi", "g_friday", "g_weekend", "g_miss", "g_love", "g_bday", "g_top8", "g_cb", "g_rawr", "g_bff", "g_party", "g_hugs"];

const DJ_MIXES = ["Friday Night Mix Vol. 3", "Mall Food Court Mashup", "Sneaker Squeak Remix", "2AM Bus Ride Mix", "Velvet Rope (Extended)", "Glow Stick Diaries"];

/** Ids of music pages, so older saved demos can pick up ones added later. */
export const MUSIC_IDS = ["u_pat", "u_static", "u_neon", "u_dust", "u_gloss", "u_juno", "u_milo", "u_djfizz", "u_djvelvet", "u_benny", "u_dot", "u_ava", "u_vhs"];

/** Addie, the mascot page (made once, by the first page on the site). */
export function mascotUser(ownerId) {
  const now = Date.now();
  const u = blankUser({
    id: MASCOT_ID, handle: "addie", name: "Addie", kind: "mascot", pronouns: "it/its", city: "The Internet", region: "", country: "",
    headline: "Welcome!! I'm everyone's first add.", mood: "welcoming", moodFace: "🤗",
    status: "say hi to someone new today!", statusTs: now, joined: now, lastLogin: now,
    aboutMe: "Hi! I'm Addie, the official greeter of thnx4add. I'm a little speech bubble who lives on the internet.\n\nI'm everyone's add so your page never feels empty. You can take me out of your Top 7 any time (I won't cry... much).",
    wantToMeet: "You! And everyone you know.",
    interests: { general: "meeting people, sparkles, saying thnx", music: "every Page Track on the site", movies: "anything with a happy ending", tv: "", books: "the dictionary (I love words)", heroes: "people who are nice online" },
    details: { relationship: "Friends with everyone", herefor: ["Friends", "Networking"], hometown: "A server somewhere", zodiac: "Gemini", occupation: "Professional greeter" },
    theme: { ...PRESETS.bubblegum, preset: "bubblegum", effect: "sparkle" },
  });
  u.top = [ownerId];
  return u;
}

export function buildSeed() {
  const now = Date.now();
  const users = {};
  users[MASCOT_ID] = blankUser({
    id: MASCOT_ID, handle: "addie", name: "Addie", kind: "mascot", pronouns: "it/its", city: "The Internet", region: "", country: "",
    headline: "Welcome!! I'm everyone's first add.", mood: "welcoming", moodFace: "🤗", onNow: true, views: 99999,
    status: "say hi to someone new today!", statusTs: now - 2 * H, joined: now - 900 * D, lastLogin: now,
    aboutMe: "Hi! I'm Addie, the official greeter of thnx4add. I'm a little speech bubble who lives on the internet.\n\nI'm your first add so your page never feels empty. You can take me out of your Top 7 any time (I won't cry... much).",
    wantToMeet: "You! And everyone you know.",
    interests: { general: "meeting people, sparkles, saying thnx", music: "every Page Track on the site", movies: "anything with a happy ending", tv: "", books: "the dictionary (I love words)", heroes: "people who are nice online" },
    details: { relationship: "Friends with everyone", herefor: ["Friends", "Networking"], hometown: "A server somewhere", zodiac: "Gemini", occupation: "Professional greeter" },
    theme: { ...PRESETS.bubblegum, preset: "bubblegum", effect: "sparkle" },
  });
  people.forEach(([id, handle, name, pronouns, birthday, city, region, headline, mood, face, preset, interests, aboutMe, wantToMeet], i) => {
    users[id] = blankUser({
      id, handle, name, pronouns, birthday, city, region, headline, mood, moodFace: face, interests, aboutMe, wantToMeet,
      onNow: i % 3 === 0, views: 300 + ((i * 7919) % 9000), rating: { sum: (12 + (i * 7) % 30) * (6 + (i % 4)), count: 12 + (i * 7) % 30, by: {} }, joined: now - (60 + i * 23) * D, lastLogin: now - (i % 5) * 7 * H,
      status: ["can't sleep", "who wants tacos", "new pics up!!", "listening to the same song on repeat", "finally friday", "need a new layout, ideas?"][i % 6], statusTs: now - (i + 1) * 3 * H,
      details: {
        relationship: ["Single", "In a relationship", "It's complicated", "Single", "Married", ""][i % 6],
        herefor: [["Friends"], ["Friends", "Networking"], ["Dating", "Friends"], ["Networking"], ["Friends", "Serious stuff"]][i % 5],
        hometown: ["Ohio", "Jersey", "Phoenix", "a tiny town", "Queens", "San Diego", "Memphis"][i % 7],
        zodiac: ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"][i % 12],
        smoke: "No", drink: ["Sometimes", "No", "Socially"][i % 3], kids: ["Someday", "No", "Not sure"][i % 3],
        education: ["College", "High school", "Some college", "Grad school"][i % 4],
        occupation: ["Barista", "Skate shop", "Web designer", "Radio DJ", "Poet / cashier", "Nurse", "Musician", "Lifeguard", "IT", "Muralist", "Teacher", "Artist", "Trail guide", "Marketing"][i],
      },
      schools: [{ name: ["Northside High", "Bayview College", "Lakewood High", "City Community College"][i % 4], years: `${2012 + (i % 3) * 3}–${2016 + (i % 3) * 3}` }],
      work: i % 2 ? [{ name: ["Bean There Cafe", "Grindhouse Skate", "Pixel Shop", "WXRD College Radio"][i % 4], role: "Crew" }] : [],
      theme: { ...PRESETS[preset], preset },
    });
  });
  // Pat: the founder, everyone's first friend
  users[FOUNDER_ID] = blankUser({
    id: FOUNDER_ID, handle: "pat", name: "Pat", pronouns: "they/them", city: "", region: "", country: "",
    headline: "I made thnx4add! Say hi anytime.", mood: "grateful", moodFace: "🙏", onNow: true, views: 1204,
    status: "thnx 4 being here!!", statusTs: now - 1 * H, joined: now - 1000 * D, lastLogin: now,
    aboutMe: "<center><font size=\"5\"><b>hi, I'm Pat!</b></font></center>\nI started thnx4add because I missed when the internet felt like hanging out with your friends.\n\nEveryone gets me as a friend when they join. If you need help, have an idea, or find a bug, message me!\n\n<marquee>thnx 4 the add ✦ thnx 4 the add ✦ thnx 4 the add</marquee>",
    wantToMeet: "Everyone! And you, specifically.",
    interests: { general: "making websites, old-school internet, music", music: "everything on everyone's Page Tracks", movies: "", tv: "", books: "", heroes: "everyone who leaves a nice comment" },
    details: { herefor: ["Friends", "Networking"], occupation: "Founder of thnx4add" },
    theme: { ...PRESETS.classic, preset: "classic" },
    track: { seed: "pat-theme", name: TRACK_NAMES[2], by: "Pat", file: "" },
  });
  users[FOUNDER_ID].founder = true;

  // a couple of people decorated their About Me with code, 2006 style
  users.u_jade.aboutMe = '<center><glitter><font size="6">~*~ JaDe ~*~</font></glitter></center>\n<marquee>welcome 2 my page!!! leave a comment or else lol</marquee>\nTheater kid turned barista. I collect <b>glitter pens</b> and <i>bad decisions</i>.\n\n<blink>If you don\'t comment back I WILL notice</blink> <rainbow>xoxo</rainbow>';
  users.u_jade.sparkleCursor = true;
  users.u_kira.aboutMe = '<center><font size="5" color="#b14cff">✧ kira ✧</font></center>\nDraws cute things. Takes commissions.\n<marquee direction="right">spooky season is all year 👻👻👻</marquee>';
  users.u_kira.sparkleCursor = true;

  bands.forEach(([id, handle, name, genre, label, city, region, headline, about, members, act = "band"], i) => {
    const preset = ["rave", "midnight", "skate", "glitter", "purple", "teal", "rave", "black", "orange", "blue", "library", "charcoal"][i];
    const showbiz = act === "comedian" || act === "filmmaker";
    users[id] = blankUser({
      id, handle, name, kind: "band", city, region, headline, aboutMe: about, mood: showbiz ? "inspired" : "rockin", moodFace: act === "comedian" ? "🎤" : act === "filmmaker" ? "🎬" : "🎸", onNow: i === 0 || i === 8,
      views: 2000 + i * 3333, joined: now - (200 + i * 40 - (i > 3 ? 150 : 0)) * D, lastLogin: now - i * 5 * H,
      status: headline, statusTs: now - (i + 2) * 5 * H,
      theme: { ...PRESETS[preset], preset },
      band: {
        act, genre, label, members,
        jokes: JOKES[id] || [],
        songs: showbiz ? [] : [0, 1, 2].map((k) => ({ name: act === "dj" ? DJ_MIXES[(i * 3 + k) % DJ_MIXES.length] : TRACK_NAMES[(i * 3 + k + 3) % TRACK_NAMES.length], seed: handle + k, plays: 900 + ((i + 1) * (k + 3) * 1373) % 20000 })),
        playsToday: 40 + i * 31,
        shows: [3, 10, 24].map((dd, k) => ({ date: now + (dd + i) * D, venue: ["The Basement", "Rec Center", "Lucky's", "The Warehouse"][(i + k) % 4], city: ["Nashville, TN", "Austin, TX", "Portland, OR", "Los Angeles, CA", "Atlanta, GA"][(i + k) % 5] })),
      },
      track: { seed: handle + "0", name: act === "dj" ? DJ_MIXES[(i * 3) % DJ_MIXES.length] : TRACK_NAMES[(i * 3 + 3) % TRACK_NAMES.length], by: name, file: "" },
    });
  });

  // friendships: everybody has Addie, and a web of friends.
  const ids = Object.keys(users).filter((x) => x !== MASCOT_ID && x !== FOUNDER_ID);
  const friends = {};
  const link = (a, b) => {
    if (a === b) return;
    friends[a] = [...new Set([...(friends[a] || []), b])];
    friends[b] = [...new Set([...(friends[b] || []), a])];
  };
  ids.forEach((id) => link(id, MASCOT_ID));
  ids.forEach((id, i) => {
    for (let k = 1; k <= 6; k++) link(id, ids[(i + k * 3) % ids.length]);
  });
  link("u_leo", "u_static");
  ids.forEach((id) => link(id, FOUNDER_ID)); // everybody has Pat
  link(FOUNDER_ID, MASCOT_ID);
  ids.forEach((id) => {
    const u = users[id];
    u.top = friends[id].filter((x) => x !== MASCOT_ID).slice(0, TOP_COUNT - 1);
    u.top.push(MASCOT_ID);
  });
  users[MASCOT_ID].top = [FOUNDER_ID, ...ids.slice(0, TOP_COUNT - 1)];
  users[FOUNDER_ID].top = [MASCOT_ID, ...ids.filter((id) => users[id].kind === "person").slice(0, TOP_COUNT - 1)];

  const lines = ["thnx 4 the add!!", "omg your new layout is SO cute", "hiii!! we should hang out soon", "call me later!!", "saw your pics, so jealous lol", "ur in my top 7 now don't make me regret it", "happy friday!!", "LOL that's so true", "miss you, come back to town!", "that show was AMAZING", "can you make me a layout??", "your page track is stuck in my head"];
  const stickers = ["", "", "thnx", "friday", "", "hi", "", "miss", "", "rawr", "", ""];
  const comments = [];
  let n = 0;
  ids.forEach((id, i) => {
    friends[id].forEach((f, k) => {
      if (k > 4) return;
      const gr = (i + k) % 4 === 1 ? GLITTER_IDS[(i * 3 + k) % GLITTER_IDS.length] : "";
      comments.push({ id: "cm_s" + n, on: id, from: f, ts: now - (n % 40) * 5 * H - k * H, text: lines[(i + k) % lines.length], sticker: gr ? "" : stickers[(i + k * 2) % stickers.length], graphic: gr, approved: true });
      n++;
    });
  });

  ["u_jade", "u_marcus", "u_sky", "u_dev", "u_kira", "u_static"].forEach((from, k) => {
    comments.push({ id: "cm_pat" + k, on: FOUNDER_ID, from, ts: now - (k + 1) * 7 * H, text: ["thnx for making this site!!", "omg the layouts on here >>>", "PAT!! hiii", "best site on the internet fr", "can u add more glitter (jk there's enough)", "thnx 4 the add!! play our new song!!"][k], sticker: "", graphic: k % 2 ? "" : ["g_thnx", "g_love", "g_hi"][k / 2], approved: true });
  });

  const blasts = [
    { id: "bl1", from: "u_jade", ts: now - 3 * H, subject: "100 QUESTIONS ABOUT ME!! repost!!", body: "1. Name: Jade\n2. Fav color: glitter (it counts)\n3. Last song you heard: the one on my page\n4. Pepsi or Coke: Dr Pepper\n5. Ever been in love: next question lol\n\nREPOST and tag ur Top 7!!" },
    { id: "bl2", from: "u_static", ts: now - 6 * H, subject: "SHOW THIS FRIDAY - The Basement", body: "All ages. $5 at the door. Bring earplugs and friends.\n\nNew song is up on our page, go play it!!" },
    { id: "bl3", from: MASCOT_ID, ts: now - 26 * H, subject: "Welcome to the thnx4add demo!", body: "This is a pretend version of the site with made-up people. Click around, change your layout, add friends, leave comments. Nothing you do here leaves your browser." },
    { id: "bl4", from: "u_priya", ts: now - 30 * H, subject: "free layouts!! take one", body: "Made 3 new layouts. Go to Layout > paste a layout code:\n\nT4A code coming in the comments of my page!" },
    { id: "bl5", from: "u_sky", ts: now - 50 * H, subject: "if you read this, comment your favorite rainy day song", body: "doing a thing. reply with a song and I'll make a mix." },
  ];

  const posts = [
    { id: "po1", by: "u_jade", ts: now - 20 * H, title: "worst shift ever (a story)", body: "So a guy ordered a large iced coffee with NO ice. Sir. That is just coffee.\n\nAnyway I'm fine. Thnx for listening.", currently: { mood: "annoyed", listening: "Glitter Static", reading: "", watching: "the clock" }, props: ["u_marcus", "u_kira"], comments: [{ from: "u_marcus", ts: now - 18 * H, text: "lmaooo no ice??" }] },
    { id: "po2", by: "u_sky", ts: now - 70 * H, title: "a poem about bus stops", body: "the bus is late again\nand so am I\nbut the rain is right on time", currently: { mood: "dreamy", listening: "Neon Lullaby", reading: "old notebooks", watching: "" }, props: ["u_jade", "u_rosa", "u_priya"], comments: [] },
    { id: "po3", by: "u_static", ts: now - 40 * H, title: "tour diary: day 3", body: "Van broke down outside a waffle place. Played an acoustic set in the parking lot. Best show of the tour honestly.", currently: { mood: "tired but happy", listening: "the van engine", reading: "a map", watching: "the road" }, props: ["u_leo", "u_dev"], comments: [{ from: "u_leo", ts: now - 39 * H, text: "the waffles tho" }] },
    { id: "po4", by: "u_priya", ts: now - 90 * H, title: "how I make a layout in 10 minutes", body: "1. Pick a background color you'd wear.\n2. Pick a pattern that doesn't hurt your eyes.\n3. Make the boxes see-through a little.\n4. Done. Go comment on 5 friends.", currently: { mood: "creative", listening: "Pixel Crush", reading: "", watching: "" }, props: ["u_omar"], comments: [] },
  ];

  const photos = [];
  ids.forEach((id, i) => {
    for (let k = 0; k < 4 + (i % 3); k++) photos.push({ id: `ph_${id}_${k}`, by: id, album: k < 3 ? "Random Pics" : "Summer", src: `gen:${id}${k}`, caption: ["me & the crew", "best day", "sunset hits different", "throwback", "don't ask", "concert!!"][(i + k) % 6], ts: now - (i + k) * 2 * D, comments: k === 0 ? [{ from: friends[id][1], ts: now - D, text: "cute pic!!" }] : [] });
  });

  const groups = [
    { id: "gr1", name: "Layout Makers Club", cat: "Art & Design", about: "Share layout codes, ask for help, show off your page.", members: ["u_priya", "u_jade", "u_kira", "u_rosa"], posts: [{ id: "gp1", from: "u_priya", ts: now - 5 * H, text: "Post your page and I'll rate your layout (nicely)" }] },
    { id: "gr2", name: "Basement Show Crew", cat: "Music", about: "Local shows, all ages, no jerks.", members: ["u_sky", "u_leo", "u_static", "u_dust", "u_marcus"], posts: [{ id: "gp2", from: "u_leo", ts: now - 9 * H, text: "Anyone got a PA we can borrow Friday?" }] },
    { id: "gr3", name: "Night Owls", cat: "Just For Fun", about: "For people who are online way too late.", members: ["u_omar", "u_kira", "u_sky", "u_dev"], posts: [] },
    { id: "gr4", name: "Pizza Club", cat: "Food", about: "We rate pizza. Seriously.", members: ["u_ben", "u_tina", "u_nia"], posts: [{ id: "gp3", from: "u_ben", ts: now - 30 * H, text: "Pineapple debate is banned. Again." }] },
  ];

  const events = [
    { id: "ev1", by: "u_static", title: "Static Valentine @ The Basement", when: now + 4 * D, where: "The Basement, Nashville TN", about: "All ages, $5. New songs!", going: ["u_leo", "u_sky", "u_marcus"], maybe: ["u_dev"], invited: [] },
    { id: "ev2", by: "u_tina", title: "Karaoke Night", when: now + 2 * D, where: "Lucky's, Chicago IL", about: "Duets encouraged. Required, actually.", going: ["u_ben", "u_nia"], maybe: [], invited: [] },
    { id: "ev3", by: "u_marcus", title: "Saturday Skate + Film", when: now + 6 * D, where: "Downtown Skatepark", about: "Bring a board. Or just watch and eat snacks.", going: ["u_sam"], maybe: ["u_omar"], invited: [] },
  ];

  const mail = [
    { id: "ml_seed", from: MASCOT_ID, to: "*new*", ts: now, subject: "Welcome to thnx4add!", body: "Hey! I'm Addie.\n\nThings to try first:\n• Change your Layout (it's the best part)\n• Pick your Top 7\n• Leave a comment on someone's page\n• Post a Blast to all your friends\n\nThnx 4 the add!", read: false, delFrom: false, delTo: false },
  ];

  const videos = [];
  Object.values(users).filter((u) => u.kind === "band").forEach((b, i) => {
    b.band.songs.slice(0, 2).forEach((sg, k) => videos.push({ id: `vd_${b.id}_${k}`, by: b.id, kind: "gen", seed: sg.seed, style: ["bars", "rings", "waves", "stars"][(i + k) % 4], title: `${sg.name} (${k ? "live" : "official video"})`, ts: now - (i * 3 + k + 1) * D, views: 400 + ((i + 2) * (k + 5) * 911) % 9000 }));
  });
  [["u_benny", "Open mic set (Tuesday)", "rings"], ["u_benny", "Pretzel stand stories", "bars"], ["u_dot", "Sketch: The Layout Intervention", "stars"], ["u_dot", "Sketch: Top 7 Court", "waves"], ["u_ava", "Paper Boats (short film)", "waves"], ["u_ava", "Festival trailer", "stars"], ["u_vhs", "Parking Lot Lines (skate edit)", "bars"], ["u_vhs", "Static Valentine music video", "rings"]].forEach(([by, title, style], k) => {
    if (users[by]) videos.push({ id: `vd_${by}_${k}`, by, kind: "gen", seed: by + title, style, title, ts: now - (k + 1) * 19 * H, views: 300 + k * 911 });
  });
  [["u_marcus", "Saturday skate sesh edit", "waves"], ["u_kira", "speedpaint: spooky cat", "stars"], ["u_priya", "making a layout in 60 seconds", "bars"], ["u_dev", "Thursday night radio set", "rings"], ["u_sam", "sunset hike timelapse", "waves"]].forEach(([by, title, style], k) => {
    if (users[by]) videos.push({ id: `vd_${by}`, by, kind: "gen", seed: by + "vid", style, title, ts: now - (k + 2) * 11 * H, views: 120 + k * 377 });
  });

  const forums = {
    cats: [
      { id: "fc_music", name: "Music", about: "Bands, songs, shows, gear." },
      { id: "fc_layouts", name: "Layouts & Codes", about: "Help with your page, share layout codes." },
      { id: "fc_tv", name: "TV & Movies", about: "What are you watching?" },
      { id: "fc_games", name: "Games", about: "Console, PC, phone, board games." },
      { id: "fc_advice", name: "Advice", about: "Life stuff. Be kind." },
      { id: "fc_random", name: "Random", about: "Anything goes (within the rules)." },
    ],
    topics: [
      { id: "ft1", cat: "fc_music", by: "u_leo", title: "Best album to play start to finish?", ts: now - 30 * H, posts: [{ from: "u_leo", ts: now - 30 * H, text: "No skipping allowed. Go." }, { from: "u_sky", ts: now - 28 * H, text: "anything with a sad violin on track 3" }, { from: "u_dev", ts: now - 20 * H, text: "a good R&B album on a rainy day, no contest" }] },
      { id: "ft2", cat: "fc_layouts", by: "u_kira", title: "how do I make my About Me sparkle??", ts: now - 10 * H, posts: [{ from: "u_kira", ts: now - 10 * H, text: "I want the glitter text everyone has" }, { from: "u_priya", ts: now - 9 * H, text: "Edit my page > About me > Add some flair > Glitter text. Then change the words!" }] },
      { id: "ft3", cat: "fc_random", by: "u_ben", title: "Pineapple on pizza: final answer", ts: now - 50 * H, posts: [{ from: "u_ben", ts: now - 50 * H, text: "This thread will settle it forever." }, { from: "u_tina", ts: now - 49 * H, text: "yes. next question." }, { from: "u_nia", ts: now - 47 * H, text: "absolutely not lol" }] },
      { id: "ft4", cat: "fc_advice", by: "u_sam", title: "first time moving to a new city, tips?", ts: now - 70 * H, posts: [{ from: "u_sam", ts: now - 70 * H, text: "Moving in a month. How do you make friends as an adult?" }, { from: "u_rosa", ts: now - 66 * H, text: "Join a group here! And say yes to everything for a month." }] },
      { id: "ft5", cat: "fc_games", by: "u_omar", title: "Post your high score in Sparkle Catch", ts: now - 6 * H, posts: [{ from: "u_omar", ts: now - 6 * H, text: "Got 412. Beat it." }] },
      { id: "ft6", cat: "fc_tv", by: "u_jade", title: "shows you'd watch again for the first time", ts: now - 15 * H, posts: [{ from: "u_jade", ts: now - 15 * H, text: "go!!" }, { from: "u_mia", ts: now - 12 * H, text: "any cooking competition tbh" }] },
    ],
  };

  const classifieds = [
    { id: "cl1", cat: "band", by: "u_static", title: "Drummer wanted (pop punk)", body: "Our drummer moved away. Practice Tue/Thu. Must own sticks and a sense of humor.", where: "Nashville, TN", ts: now - 20 * H },
    { id: "cl2", cat: "rides", by: "u_sky", title: "Ride to the Neon Lullaby show?", body: "Will pay gas + snacks. Leaving Portland Friday afternoon.", where: "Portland, OR", ts: now - 8 * H },
    { id: "cl3", cat: "roommates", by: "u_tina", title: "Room open in 3-bedroom", body: "Quiet-ish house, two nurses and a cat. Close to the train.", where: "Chicago, IL", ts: now - 40 * H },
    { id: "cl4", cat: "jobs", by: "u_jade", title: "Barista needed (weekends)", body: "Bean There Cafe is hiring! Must tolerate my singing.", where: "Tampa, FL", ts: now - 26 * H },
    { id: "cl5", cat: "sale", by: "u_omar", title: "Old flip phones, 3 for $10", body: "They work. Mostly. Great for nostalgia.", where: "Detroit, MI", ts: now - 60 * H },
    { id: "cl6", cat: "free", by: "u_rosa", title: "Free paint (leftover from murals)", body: "Purple, teal and a weird orange. Come grab it.", where: "Albuquerque, NM", ts: now - 14 * H },
    { id: "cl7", cat: "lost", by: "u_marcus", title: "Lost: green skateboard wheel", body: "Near the downtown skatepark. Sentimental value, it's just a wheel.", where: "Long Beach, CA", ts: now - 5 * H },
  ];

  const scores = { catch: [{ by: "u_omar", score: 412, ts: now - 6 * H }, { by: "u_kira", score: 365, ts: now - 20 * H }, { by: "u_marcus", score: 290, ts: now - 30 * H }], memory: [{ by: "u_priya", score: 14, ts: now - 9 * H }, { by: "u_jade", score: 18, ts: now - 40 * H }] };

  return { v: 1, users, friends, videos, chats: {}, invites: [], forums, classifieds, scores, requests: [], comments, blasts, posts, photos, groups, events, mail, session: { me: null } };
}

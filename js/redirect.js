// thnx4add.com/somebody → opens somebody's page (the site itself lives at thnx4add.com/#/…).
const path = decodeURIComponent(location.pathname.replace(/^\/+|\/+$/g, ""));
const known = ["home", "browse", "music", "videos", "forums", "classifieds", "schools", "comedy", "film", "games", "invite", "groups", "events", "signin", "signup", "about", "terms", "privacy", "settings", "mail", "blasts"];
const target = !path ? "/" : known.includes(path.toLowerCase()) ? `/#/${path.toLowerCase()}` : /^[a-z0-9._]{3,24}$/i.test(path) ? `/#/u/${path.toLowerCase()}` : "/";
location.replace(target);

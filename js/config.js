// Where the site's shared database lives (Supabase). These two values are meant to be
// public: they only let the website talk to the database, and the database's own rules
// (Row Level Security in supabase/setup.sql) decide what anyone can read or change.
export const SUPABASE_URL = "https://zrzhvwzvgzyquywbuten.supabase.co";
export const SUPABASE_KEY = "sb_publishable_u34S4-G0fV6scYzd3kGw7g_mf6FnMiD";
export const PICS_URL = `${SUPABASE_URL}/storage/v1/object/public/pics/`;

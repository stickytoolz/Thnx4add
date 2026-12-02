// Live safety check for thnx4add's database. Makes two throwaway accounts, checks the rules,
// then deletes both accounts (and everything they made).
// Run:  npm i @supabase/supabase-js@2.119.0 && node supabase/livecheck.mjs
import { createClient } from "@supabase/supabase-js";

const URL = "https://zrzhvwzvgzyquywbuten.supabase.co";
const KEY = "sb_publishable_u34S4-G0fV6scYzd3kGw7g_mf6FnMiD";
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const results = [];
const check = (name, ok, extra = "") => { results.push([ok ? "PASS" : "FAIL", name, extra]); console.log(ok ? "PASS" : "FAIL", name, extra); };
const tag = Math.random().toString(36).slice(2, 8);

async function makeUser(label) {
  const c = createClient(URL, KEY, opts);
  const email = `t4a.check.${label}.${tag}@thnx4add.com`;
  const { data, error } = await c.auth.signUp({ email, password: "Check-" + tag + "-pass!" });
  if (error || !data.session) throw new Error(`signup ${label}: ${error?.message || "no session (is Confirm email on?)"}`);
  return { c, id: data.user.id, email };
}

const anon = createClient(URL, KEY, opts);
let A, B;
try {
  // 0. public read works without signing in, and Pat exists
  const { data: pub, error: pe } = await anon.from("docs").select("id,kind,data").eq("kind", "user");
  check("anyone can read pages", !pe && Array.isArray(pub), pe?.message || `${pub?.length} pages`);
  const pat = pub?.find((r) => r.data?.handle === "pat");
  check("Pat's page exists", !!pat);
  const founder = pat?.id;

  A = await makeUser("a");
  B = await makeUser("b");
  check("two test accounts signed up", true);

  // 1. make pages
  const page = (id, handle) => ({ id, kind: "user", data: { handle, name: "Check " + handle, kind: "person", joined: Date.now(), top: [] } });
  let r = await A.c.from("docs").insert(page(A.id, "chk_a_" + tag));
  check("A makes own page", !r.error, r.error?.message);
  r = await B.c.from("docs").insert(page(B.id, "chk_b_" + tag));
  check("B makes own page", !r.error, r.error?.message);
  r = await B.c.from("docs").insert(page(A.id, "chk_x_" + tag));
  check("B can't make a page for A", !!r.error);

  // 2. reserved / duplicate handles
  const C = await makeUser("c");
  r = await C.c.from("docs").insert(page(C.id, "pat"));
  check("nobody else can take 'pat'", !!r.error, r.error?.message);
  r = await C.c.from("docs").insert(page(C.id, "chk_a_" + tag));
  check("duplicate page address blocked", !!r.error, r.error?.message);
  await C.c.rpc("delete_me");

  // 3. auto-friends with Pat + welcome comment
  const { data: fr } = await A.c.from("docs").select("id,data").eq("kind", "friendship");
  check("new page auto-friends Pat", !!fr?.some((x) => [x.data.a, x.data.b].includes(founder) && [x.data.a, x.data.b].includes(A.id)));
  const { data: wc } = await A.c.from("docs").select("id,data").eq("id", "cm:welcome:" + A.id);
  check("welcome comment from Pat", wc?.length === 1);

  // 4. posting as someone else is blocked
  r = await B.c.from("docs").insert({ id: "cm-fake-" + tag, kind: "comment", data: { on: A.id, from: A.id, text: "fake", ts: Date.now() } });
  check("can't post a comment as someone else", !!r.error, r.error?.message);
  r = await B.c.from("docs").insert({ id: "cm-real-" + tag, kind: "comment", data: { on: A.id, from: B.id, text: "hi", ts: Date.now(), approved: true } });
  check("B comments on A's page", !r.error, r.error?.message);

  // 5. editing someone else's page is blocked
  r = await B.c.from("docs").update({ data: { handle: "hacked", name: "hacked" } }).eq("id", A.id).select();
  check("B can't edit A's page", !r.error && r.data.length === 0 || !!r.error);
  const { data: still } = await anon.from("docs").select("data").eq("id", A.id).single();
  check("A's page unchanged", still?.data?.name === "Check chk_a_" + tag);

  // 6. friendships need an add first
  r = await B.c.from("docs").insert({ id: "fr-force-" + tag, kind: "friendship", data: { a: A.id, b: B.id, ts: Date.now() } });
  check("can't force a friendship", !!r.error, r.error?.message);
  r = await B.c.from("docs").insert({ id: "rq-" + tag, kind: "request", data: { from: B.id, to: A.id, ts: Date.now() } });
  check("B sends A an add", !r.error, r.error?.message);
  r = await A.c.from("docs").insert({ id: "fr-ok-" + tag, kind: "friendship", data: { a: A.id, b: B.id, ts: Date.now() } });
  check("A accepts (friendship made)", !r.error, r.error?.message);
  r = await A.c.from("docs").delete().eq("id", "rq-" + tag);
  check("A clears the add request", !r.error, r.error?.message);

  // 7. mail is private
  r = await A.c.from("docs").insert({ id: "ml-" + tag, kind: "mail", data: { from: A.id, to: founder, subject: "livecheck (ignore)", body: "test", ts: Date.now(), read: true, trashTo: true } });
  check("A sends mail", !r.error, r.error?.message);
  const { data: peek } = await B.c.from("docs").select("id").eq("id", "ml-" + tag);
  check("B can't read A's mail", peek?.length === 0);
  const { data: anonPeek } = await anon.from("docs").select("id").eq("kind", "mail");
  check("signed-out visitors can't read any mail", anonPeek?.length === 0);
  await A.c.from("docs").delete().eq("id", "ml-" + tag);

  // 8. shared actions
  r = await A.c.from("docs").insert({ id: "po-" + tag, kind: "post", data: { by: A.id, title: "t", body: "b", ts: Date.now(), props: [], comments: [] } });
  const { data: propped, error: pe2 } = await B.c.rpc("act", { p_action: "props", p_id: "po-" + tag, p_payload: {} });
  check("B gives props on A's post", !pe2 && propped?.props?.includes(B.id), pe2?.message);
  const { error: badAct } = await B.c.rpc("act", { p_action: "nope", p_id: "po-" + tag, p_payload: {} });
  check("unknown actions are refused", !!badAct);
  const { error: viewErr } = await anon.rpc("act", { p_action: "view", p_id: A.id, p_payload: {} });
  check("page views count (signed out too)", !viewErr, viewErr?.message);

  // 9. pictures: own folder only
  const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64"));
  r = await A.c.storage.from("pics").upload(`${A.id}/check/${tag}.png`, png, { contentType: "image/png" });
  check("A uploads a pic to own folder", !r.error, r.error?.message);
  r = await B.c.storage.from("pics").upload(`${A.id}/check/${tag}-b.png`, png, { contentType: "image/png" });
  check("B can't upload into A's folder", !!r.error, r.error?.message);
  const pub2 = await fetch(`${URL}/storage/v1/object/public/pics/${A.id}/check/${tag}.png`);
  check("pics are viewable", pub2.ok, String(pub2.status));
  await A.c.storage.from("pics").remove([`${A.id}/check/${tag}.png`]);

  // 10. live updates
  const live = createClient(URL, KEY, opts);
  let got = false;
  const ch = live.channel("check").on("postgres_changes", { event: "INSERT", schema: "public", table: "docs" }, (p) => { if (p.new?.id === "bl-" + tag) got = true; });
  await new Promise((res) => ch.subscribe((s) => s === "SUBSCRIBED" && res()));
  await new Promise((res) => setTimeout(res, 1500)); // let the live connection settle
  await A.c.from("docs").insert({ id: "bl-" + tag, kind: "blast", data: { from: A.id, subject: "livecheck", body: "test", ts: Date.now() } });
  for (let i = 0; i < 40 && !got; i++) await new Promise((res) => setTimeout(res, 300));
  check("live updates arrive", got);
  await live.removeAllChannels();

  // 11. phone notifications: only you can see or change your phone's push address
  const ep = `https://fcm.googleapis.com/fcm/send/livecheck-${tag}`;
  const sub = { endpoint: ep, keys: { p256dh: "x", auth: "y" } };
  const ps1 = await anon.rpc("push_save", { p_sub: sub, p_kinds: {} });
  check("strangers can't save push addresses", !!ps1.error);
  const ps2 = await A.c.rpc("push_save", { p_sub: sub, p_kinds: { chatmsg: false } });
  check("you can save your phone's push address", !ps2.error, ps2.error?.message);
  const ps3 = await A.c.rpc("push_save", { p_sub: { endpoint: "https://evil.example.com/x" }, p_kinds: {} });
  check("only real push services are accepted", !!ps3.error);
  const { data: mine } = await A.c.from("push_subs").select("endpoint, kinds");
  check("you can see your own push settings", (mine || []).length === 1 && mine[0].kinds.chatmsg === false);
  const { data: theirs } = await B.c.from("push_subs").select("endpoint");
  check("others can't see your push address", (theirs || []).length === 0);
  await B.c.rpc("push_forget", { p_endpoint: ep });
  const { data: kept } = await A.c.from("push_subs").select("endpoint");
  check("others can't turn off your notifications", (kept || []).length === 1);
  await A.c.rpc("push_forget", { p_endpoint: ep });
  const { data: gone } = await A.c.from("push_subs").select("endpoint");
  check("you can turn off your notifications", (gone || []).length === 0);
} catch (e) {
  check("script ran", false, e.message);
} finally {
  for (const u of [A, B]) {
    if (!u) continue;
    const { error } = await u.c.rpc("delete_me");
    check("cleanup: delete test account", !error, error?.message);
  }
  const { data: left } = await anon.from("docs").select("id").like("id", `%${tag}%`);
  check("cleanup: nothing left behind", (left || []).length === 0, `${(left || []).length} left`);
  const fails = results.filter((x) => x[0] === "FAIL");
  console.log(`\n${results.length - fails.length}/${results.length} passed`);
  process.exit(fails.length ? 1 : 0);
}

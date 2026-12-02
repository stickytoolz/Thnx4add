// thnx4add notification sender. The database calls this right after someone gets a
// comment, an add request, mail or a chat message; it sends a phone notification to
// every device where that person turned notifications on.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { send } from "./webpush.ts";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const SECRET = Deno.env.get("PUSH_SECRET") ?? "";
const vapid = {
  jwk: JSON.parse(Deno.env.get("VAPID_PRIVATE_JWK") ?? "{}"),
  publicKey: Deno.env.get("VAPID_PUBLIC") ?? "",
  subject: "https://thnx4add.com",
};

const clip = (s: unknown, n: number) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

async function nameOf(id: string) {
  const { data } = await sb.from("docs").select("data").eq("id", id).eq("kind", "user").maybeSingle();
  return { name: clip(data?.data?.name || data?.data?.handle || "Someone", 40), handle: data?.data?.handle as string | undefined };
}

Deno.serve(async (req) => {
  if (!SECRET || req.headers.get("x-push-secret") !== SECRET) return new Response("no", { status: 401 });
  const { id, test } = await req.json().catch(() => ({}));

  // "Send me a test" from Settings: buzz only that person's own phones.
  if (typeof test === "string") {
    const { data: subs } = await sb.from("push_subs").select("endpoint, sub").eq("owner", test);
    const msg = { title: "🔔 Test from thnx4add", body: "Notifications work on this phone! Tap to open Settings.", url: "#/settings", tag: "test" };
    const sent: number[] = [];
    for (const s of subs ?? []) {
      try {
        const status = await send(s.sub, JSON.stringify(msg), vapid);
        sent.push(status);
        if (status === 404 || status === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
      } catch (_e) { sent.push(0); }
    }
    return Response.json({ sent });
  }
  if (typeof id !== "string") return new Response("bad", { status: 400 });

  const { data: doc } = await sb.from("docs").select("id, kind, owner, target, data, created_at").eq("id", id).maybeSingle();
  if (!doc || !doc.target) return Response.json({ skipped: "no doc" });
  if (Date.now() - Date.parse(doc.created_at) > 10 * 60 * 1000) return Response.json({ skipped: "old" });

  const d = doc.data || {};
  const author = String(d.from || d.by || doc.owner);
  if (author === doc.target) return Response.json({ skipped: "self" });

  // Don't notify about people you blocked.
  const { data: blocked } = await sb.from("docs").select("id").eq("kind", "block").eq("owner", doc.target).eq("target", author).limit(1);
  if (blocked?.length) return Response.json({ skipped: "blocked" });

  const { data: subs } = await sb.from("push_subs").select("endpoint, sub, kinds").eq("owner", doc.target);
  const wanted = (subs ?? []).filter((s) => s.kinds?.[doc.kind] !== false);
  if (!wanted.length) return Response.json({ skipped: "no phones" });

  const who = await nameOf(author);
  const me = await nameOf(doc.target);
  let msg: { title: string; body: string; url: string; tag: string };
  if (doc.kind === "comment") {
    msg = { title: `💬 ${who.name} left you a comment`, body: clip(d.text, 140) || "Tap to see it on your page.",
      url: me.handle ? `#/u/${encodeURIComponent(me.handle)}/comments` : "#/home", tag: "comment" };
  } else if (doc.kind === "request") {
    msg = { title: `💌 ${who.name} wants to add you!`, body: clip(d.note, 140) || "Tap to say yes (or no).", url: "#/requests", tag: "request" };
  } else if (doc.kind === "mail") {
    msg = { title: `📬 New message from ${who.name}`, body: clip(d.subject || d.body, 140) || "Tap to read it.", url: "#/mail", tag: "mail" };
  } else {
    msg = { title: `💭 ${who.name}`, body: clip(d.text, 140) || "sent you a chat", url: `#/home?chat=${encodeURIComponent(author)}`, tag: `chat-${author}` };
  }

  const results: number[] = [];
  for (const s of wanted) {
    try {
      const status = await send(s.sub, JSON.stringify(msg), vapid);
      results.push(status);
      if (status === 404 || status === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
    } catch (_e) {
      results.push(0);
    }
  }
  return Response.json({ sent: results });
});

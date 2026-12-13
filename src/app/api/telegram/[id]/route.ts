import { timingSafeEqual } from "node:crypto";
import { allow } from "@/lib/auth";
import { statusText } from "@/config/status";
import { count, sb } from "@/lib/supabase";
import { getBots, send } from "@/lib/telegram";
import { parseCommand } from "@/lib/tg-commands";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const HELP = "VITRINO bot buyruqlari:\n/status RAQAM KOD — buyurtma holati\n/watch RAQAM KOD — holat o‘zgarganda xabar olish\n/stop — xabarlarni o‘chirish\n/id — chat ID";

// Telegram shu manzilga xabarlarni yuboradi. Maxfiy sarlavha mos kelmasa, hech narsa qilinmaydi.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const secret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  const bot = UUID.test(id) ? (await getBots()).find((b) => b.id === id) : undefined;
  if (!bot || !secret || !same(secret, bot.webhook_secret)) return new Response("forbidden", { status: 403 });

  const update = (await req.json().catch(() => null)) as { message?: { text?: string; chat?: { id: number; first_name?: string; type?: string } } } | null;
  const msg = update?.message;
  if (!msg?.chat || typeof msg.text !== "string") return Response.json({ ok: true });
  const chat = msg.chat.id;
  const reply = (t: string) => send(bot.token, chat, t);
  if (!(await allow(`tg:${chat}`, 20, 60))) return Response.json({ ok: true });

  const c = parseCommand(msg.text);
  const rpc = async (fn: string, body: object) => { const r = await sb(`/rest/v1/rpc/${fn}`, { service: true, method: "POST", body: JSON.stringify(body) }); return r.ok ? await r.json() : null; };
  switch (c?.cmd) {
    case "start":
      await sb("/rest/v1/telegram_subscribers?on_conflict=bot_id,chat_id", { service: true, method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify({ bot_id: bot.id, chat_id: chat, name: (msg.chat.first_name ?? "").slice(0, 60) }) });
      await reply(`Salom! VITRINO botiga xush kelibsiz.\n\n${HELP}`); break;
    case "stats": {
      if (chat !== bot.admin_chat_id) { await reply(HELP); break; }
      const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" }) + "T00:00:00+05:00").toISOString();
      const [td, nw, all, cl] = await Promise.all([count(`orders?select=id&created_at=gte.${today}`, { service: true }), count("orders?select=id&status=eq.NEW", { service: true }), count("orders?select=id", { service: true }), count("clients?select=id", { service: true })]);
      await reply(`📊 VITRINO\nBugun: ${td} buyurtma\nYangi (javobsiz): ${nw}\nJami buyurtma: ${all}\nMijozlar: ${cl}`); break;
    }
    case "new": {
      if (chat !== bot.admin_chat_id) { await reply(HELP); break; }
      const r = await sb("/rest/v1/orders?select=order_number,name,phone&status=eq.NEW&order=created_at.desc&limit=5", { service: true });
      const rows = r.ok ? ((await r.json()) as { order_number: string; name: string; phone: string }[]) : [];
      await reply(rows.length ? `🆕 Yangi buyurtmalar:\n${rows.map((o) => `${o.order_number} — ${o.name}, ${o.phone}`).join("\n")}` : "Yangi buyurtma yo‘q ✅"); break;
    }
    case "id": await reply(`Chat ID: ${chat}`); break;
    case "stop":
      await sb(`/rest/v1/telegram_subscribers?bot_id=eq.${bot.id}&chat_id=eq.${chat}`, { service: true, method: "DELETE" });
      await sb(`/rest/v1/order_watchers?bot_id=eq.${bot.id}&chat_id=eq.${chat}`, { service: true, method: "DELETE" });
      await reply("Xabarlar o‘chirildi."); break;
    case "status": {
      if (c.args.length < 2) { await reply("Format: /status RAQAM KOD"); break; }
      const rows = (await rpc("track_order", { p_number: c.args[0], p_code: c.args[1] })) as { order_number: string; status: string }[] | null;
      await reply(rows?.[0] ? `📦 ${rows[0].order_number}: ${statusText[rows[0].status] ?? rows[0].status}` : "Buyurtma topilmadi. Raqam va kodni tekshiring."); break;
    }
    case "watch": {
      if (c.args.length < 2) { await reply("Format: /watch RAQAM KOD"); break; }
      const ok = await rpc("watch_order", { p_number: c.args[0], p_code: c.args[1], p_bot: bot.id, p_chat: chat });
      await reply(ok === true ? "✅ Ulandi. Buyurtma holati o‘zgarsa, xabar beraman." : "Buyurtma topilmadi. Raqam va kodni tekshiring."); break;
    }
    default: await reply(HELP);
  }
  return Response.json({ ok: true });
}

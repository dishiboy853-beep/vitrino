import { NextResponse } from "next/server";
import { allow } from "@/lib/auth";
import { UUID, decrypt, enforceExpiry, getConfig, hookOff, isLive, log, miniAppUrl, secretEq, type BfBot, type BfItem, type BotConfig } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { tg } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Mijoz botlari uchun haqiqiy Telegram webhook. Har bir bot o'z maxfiy kaliti bilan tekshiriladi.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  const r = await sb(`/rest/v1/bf_bots?select=id,user_id,name,kind,status,running,welcome,auto_reply,trial_ends_at,paid_until,deleted_at,token_enc,webhook_secret&id=eq.${id}`, { service: true });
  const [bot] = r.ok ? ((await r.json()) as (BfBot & { token_enc: string; webhook_secret: string })[]) : [];
  if (!bot || !secretEq(req.headers.get("x-telegram-bot-api-secret-token") ?? "", bot.webhook_secret)) return new NextResponse(null, { status: 403 });
  const token = decrypt(bot.token_enc);
  if (!token) return NextResponse.json({ ok: false });
  if (!bot.running || !isLive(bot)) {
    // Muddat tugagan yoki to'xtatilgan bot: webhook o'chiriladi va holat yangilanadi.
    await hookOff(token); await enforceExpiry(bot.user_id);
    return NextResponse.json({ ok: true });
  }
  if (!(await allow(`bfhook:${id}`, 240, 60))) return NextResponse.json({ ok: true });
  const cfg: BotConfig = bot.kind === "movie" ? await getConfig(id) : {};
  let upd: { message?: { chat?: { id?: number; type?: string }; from?: { first_name?: string; username?: string }; text?: string } };
  try { upd = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const chat = upd.message?.chat?.id, t = (upd.message?.text ?? "").trim().slice(0, 200);
  if (!chat || upd.message?.chat?.type !== "private" || !t) return NextResponse.json({ ok: true });
  // Obunachini eslab qolamiz (ommaviy xabar uchun). Jadval bo'lmasa jim o'tib ketadi.
  const from = upd.message?.from;
  await sb("/rest/v1/bf_subscribers?on_conflict=bot_id,chat_id", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ bot_id: id, chat_id: chat, first_name: from?.first_name?.slice(0, 100) ?? null, username: from?.username?.slice(0, 64) ?? null, blocked: false, last_seen: new Date().toISOString() }) }).catch(() => null);

  const ir = await sb(`/rest/v1/bf_items?select=kind,code,title,body,url&bot_id=eq.${id}&order=sort.asc,created_at.asc&limit=400`, { service: true });
  const items = ir.ok ? ((await ir.json()) as Pick<BfItem, "kind" | "code" | "title" | "body" | "url">[]) : [];
  const buttons = items.filter((x) => x.kind === "button");
  const rows: { text: string }[][] = [];
  buttons.forEach((b, i) => { if (i % 2 === 0) rows.push([]); rows[rows.length - 1].push({ text: b.title }); });
  const keyboard = rows.length ? { keyboard: rows, resize_keyboard: true } : undefined;
  const say = async (text: string, markup?: Record<string, unknown>) => {
    const res = await tg(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : keyboard ? { reply_markup: keyboard } : {}) });
    await log(id, res.ok ? "msg" : "error", res.ok ? "xabar" : "Javob yuborilmadi");
  };
  const appBtn = bot.kind === "miniapp" ? { inline_keyboard: [[{ text: "📱 Ilovani ochish", web_app: { url: miniAppUrl(id) } }]] } : undefined;
  const lower = t.toLowerCase();

  if (/^\/start(\s|@|$)/i.test(t)) { await say(bot.welcome, keyboard); if (appBtn) await say("Ilovani ochish uchun tugmani bosing 👇", appBtn); return NextResponse.json({ ok: true }); }
  const btn = buttons.find((b) => b.title.toLowerCase() === lower);
  if (btn) { await say(btn.body || btn.title); return NextResponse.json({ ok: true }); }
  if (appBtn && /^\/app(\s|@|$)/i.test(t)) { await say("Ilovani ochish uchun tugmani bosing 👇", appBtn); return NextResponse.json({ ok: true }); }

  if (bot.kind === "movie") {
    const movies = items.filter((x) => x.kind === "movie");
    if (/^\/(list|kinolar)(\s|@|$)/i.test(t)) {
      await say(movies.length ? "🎬 Kinolar (kodini yuboring):\n" + movies.slice(0, 60).map((m) => `${m.code ?? "•"} — ${m.title}`).join("\n") : "Hozircha kinolar qo‘shilmagan.");
      return NextResponse.json({ ok: true });
    }
    const q = lower.replace(/^#/, "");
    const m = movies.find((x) => x.code?.toLowerCase() === q) ?? (q.length >= 3 ? movies.find((x) => x.title.toLowerCase().includes(q)) : undefined);
    if (m) {
      const tm = m.url?.match(/^https:\/\/t\.me\/(?:c\/(\d+)|([A-Za-z0-9_]{4,}))\/(\d+)/);
      let sent = false;
      if (tm) {
        const from = tm[1] ? `-100${tm[1]}` : `@${tm[2]}`;
        sent = (await tg(token, "copyMessage", { chat_id: chat, from_chat_id: from, message_id: Number(tm[3]), ...(keyboard ? { reply_markup: keyboard } : {}) })).ok;
        if (!sent) await log(id, "warn", "Kinoni nusxalab bo‘lmadi: bot kanalda admin emas yoki havola noto‘g‘ri");
        else await log(id, "msg", "kino");
      }
      if (!sent) await say(`🎬 ${m.title}${m.code ? ` (kod: ${m.code})` : ""}${m.body ? `\n\n${m.body}` : ""}${m.url ? `\n\n${m.url}` : ""}`);
      return NextResponse.json({ ok: true });
    }
    await say(cfg.not_found || "Bunday kino topilmadi. Kodni tekshiring yoki /list ni yuboring.");
    return NextResponse.json({ ok: true });
  }
  await say(bot.auto_reply || bot.welcome);
  return NextResponse.json({ ok: true });
}

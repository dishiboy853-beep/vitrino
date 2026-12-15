import { NextResponse } from "next/server";
import { allow } from "@/lib/auth";
import { UUID, decrypt, enforceExpiry, hookOff, isLive, log, secretEq, type BfBot } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { send } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Mijoz botlari uchun haqiqiy Telegram webhook. Har bir bot o'z maxfiy kaliti bilan tekshiriladi.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  const r = await sb(`/rest/v1/bf_bots?select=id,user_id,name,status,running,welcome,auto_reply,trial_ends_at,paid_until,deleted_at,token_enc,webhook_secret&id=eq.${id}`, { service: true });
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
  let upd: { message?: { chat?: { id?: number; type?: string }; text?: string } };
  try { upd = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const chat = upd.message?.chat?.id, t = (upd.message?.text ?? "").trim();
  if (!chat || upd.message?.chat?.type !== "private") return NextResponse.json({ ok: true });
  const reply = /^\/start(\s|@|$)/i.test(t) ? bot.welcome : /^\/help(\s|@|$)/i.test(t) ? (bot.auto_reply || bot.welcome) : (bot.auto_reply || bot.welcome);
  const res = await send(token, chat, reply);
  await log(id, res.ok ? "msg" : "error", res.ok ? "xabar" : "Javob yuborilmadi");
  return NextResponse.json({ ok: true });
}

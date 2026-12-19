import { NextResponse } from "next/server";
import { getToken, runDue, secretEq } from "@/lib/bf";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Kunlik tekshiruv (Vercel Cron): vaqti kelgan rejalashtirilgan xabarlarni yuboradi.
// CRON_SECRET o'rnatilmagan bo'lsa ishlamaydi (hech kim chaqira olmaydi).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !secretEq(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return NextResponse.json({ ok: false }, { status: 401 });
  const r = await sb(`/rest/v1/bf_sched?select=bot_id&done=eq.false&send_at=lte.${encodeURIComponent(new Date().toISOString())}&limit=50`, { service: true });
  const ids = r.ok ? [...new Set(((await r.json()) as { bot_id: string }[]).map((x) => x.bot_id))] : [];
  let sent = 0;
  for (const id of ids) {
    const b = await sb(`/rest/v1/bf_bots?select=running,deleted_at&id=eq.${id}`, { service: true });
    const [bot] = b.ok ? ((await b.json()) as { running: boolean; deleted_at: string | null }[]) : [];
    if (!bot || !bot.running || bot.deleted_at) continue;
    try { const tk = await getToken(id); if (tk) sent += await runDue(id, tk); } catch { /* keyingisiga o'tamiz */ }
  }
  return NextResponse.json({ ok: true, sent });
}

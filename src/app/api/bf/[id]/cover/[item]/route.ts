import { NextResponse } from "next/server";
import { allow } from "@/lib/auth";
import { UUID, decrypt, isLive, type BfBot } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { tg } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Kino muqovasi: Telegram videosining kichik rasmi. Bot tokeni brauzerga chiqmaydi, rasm shu yerdan uzatiladi va keshlanadi.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; item: string }> }) {
  const { id, item } = await params;
  if (!UUID.test(id) || !UUID.test(item)) return new NextResponse(null, { status: 404 });
  if (!(await allow(`bfcover:${id}`, 600, 60))) return new NextResponse(null, { status: 429 });
  const [br, ir] = await Promise.all([
    sb(`/rest/v1/bf_bots?select=id,status,running,trial_ends_at,paid_until,deleted_at,token_enc&id=eq.${id}`, { service: true }),
    sb(`/rest/v1/bf_items?select=thumb&id=eq.${item}&bot_id=eq.${id}&kind=eq.movie`, { service: true }),
  ]);
  const [bot] = br.ok ? ((await br.json()) as (BfBot & { token_enc: string })[]) : [];
  const [row] = ir.ok ? ((await ir.json()) as { thumb: string | null }[]) : [];
  if (!bot || !row?.thumb || !bot.running || !isLive(bot)) return new NextResponse(null, { status: 404 });
  const token = decrypt(bot.token_enc);
  if (!token) return new NextResponse(null, { status: 404 });
  const f = await tg(token, "getFile", { file_id: row.thumb });
  const path = (f.result as { file_path?: string } | undefined)?.file_path;
  if (!f.ok || !path || !/^[\w\-/.]+$/.test(path)) return new NextResponse(null, { status: 404 });
  const img = await fetch(`https://api.telegram.org/file/bot${token}/${path}`).catch(() => null);
  if (!img?.ok) return new NextResponse(null, { status: 404 });
  return new NextResponse(await img.arrayBuffer(), { headers: { "Content-Type": img.headers.get("content-type")?.startsWith("image/") ? img.headers.get("content-type")! : "image/jpeg", "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" } });
}

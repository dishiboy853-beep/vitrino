import { toCsv } from "@/lib/csv";
import { UUID } from "@/lib/bf";
import { getCustomer } from "@/lib/customer";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Faqat bot egasi o'z obunachilarini yuklab oladi.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const c = await getCustomer();
  if (!c || c.blocked || !UUID.test(id)) return new Response("Ruxsat yo‘q", { status: 401 });
  const own = await sb(`/rest/v1/bf_bots?select=id&id=eq.${id}&user_id=eq.${c.id}&deleted_at=is.null`, { service: true });
  if (!own.ok || !((await own.json()) as unknown[]).length) return new Response("Topilmadi", { status: 404 });
  const r = await sb(`/rest/v1/bf_subscribers?select=chat_id,first_name,username,blocked,created_at,last_seen&bot_id=eq.${id}&order=created_at.desc&limit=5000`, { service: true });
  const rows = r.ok ? ((await r.json()) as Record<string, unknown>[]) : [];
  return new Response(toCsv(rows, ["chat_id", "first_name", "username", "blocked", "created_at", "last_seen"]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="obunachilar.csv"', "Cache-Control": "no-store" } });
}

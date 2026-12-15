import { getAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getAdmin())) return new Response("Ruxsat yo‘q", { status: 401 });
  const r = await sb("/rest/v1/bf_payments?select=created_at,plan_name,plan_days,amount,status,reject_reason,reviewed_at,bot_id,user_id&order=created_at.desc&limit=5000", { service: true });
  const rows = r.ok ? ((await r.json()) as Record<string, unknown>[]) : [];
  return new Response(toCsv(rows, ["created_at", "plan_name", "plan_days", "amount", "status", "reject_reason", "reviewed_at", "bot_id", "user_id"]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="botfactory-tolovlar.csv"', "Cache-Control": "no-store" } });
}

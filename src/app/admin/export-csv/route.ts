import { getAdmin } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { sb } from "@/lib/supabase";

const sets: Record<string, { table: string; cols: string[] }> = {
  orders: { table: "orders", cols: ["order_number", "created_at", "status", "name", "phone", "email", "telegram", "budget", "deadline", "description"] },
  clients: { table: "clients", cols: ["name", "phone", "email", "telegram", "tags", "is_important", "created_at"] },
  audit: { table: "audit_logs", cols: ["created_at", "action", "entity", "entity_id", "actor_id"] },
  finance: { table: "finance_records", cols: ["occurred_on", "kind", "amount", "currency", "note"] },
};

export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return new Response("Ruxsat yo‘q", { status: 401 });
  const t = new URL(req.url).searchParams.get("t") ?? "";
  if (t === "users") {
    const res = await sb("/auth/v1/admin/users?per_page=200", { service: true });
    if (!res.ok) return new Response("Eksport bajarilmadi", { status: 502 });
    const us = ((await res.json()) as { users: { id: string; email?: string; created_at: string; last_sign_in_at?: string; app_metadata?: { provider?: string; providers?: string[] }; user_metadata?: { full_name?: string; name?: string } }[] }).users
      .filter((u) => [u.app_metadata?.provider, ...(u.app_metadata?.providers ?? [])].some((p) => p === "google" || p === "apple"));
    const rowsU = us.map((u) => ({ name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? "", email: u.email ?? "", provider: (u.app_metadata?.providers ?? [u.app_metadata?.provider]).join(" "), created_at: u.created_at, last_sign_in_at: u.last_sign_in_at ?? "" }));
    return new Response(toCsv(rowsU, ["name", "email", "provider", "created_at", "last_sign_in_at"]), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="vitrino-users-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
  }
  const set = sets[t];
  if (!set) return new Response("Noto‘g‘ri so‘rov", { status: 400 });
  const rows: Record<string, unknown>[] = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await sb(`/rest/v1/${set.table}?select=${set.cols.join(",")}&order=created_at.desc&limit=1000&offset=${offset}`, { token: admin.token });
    if (!res.ok) return new Response("Eksport bajarilmadi", { status: 502 });
    const page = (await res.json()) as Record<string, unknown>[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return new Response(toCsv(rows, set.cols), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="vitrino-${set.table}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}

"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { notifyWatchers } from "@/lib/telegram";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Buyurtma suhbatida admin javobi
export async function replyToOrder(orderId: string, form: FormData) {
  const { token } = await requireAdmin();
  const body = String(form.get("body") ?? "").trim().slice(0, 2000);
  if (!UUID.test(orderId) || !body) return;
  const res = await sb("/rest/v1/order_messages", { token, method: "POST", body: JSON.stringify({ order_id: orderId, sender: "admin", body }) });
  if (!res.ok) throw new Error("Xabar yuborilmadi");
  await notifyWatchers(orderId, `💬 VITRINO javobi: ${body.slice(0, 500)}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

// CRM: mijoz eslatmasi
export async function addClientNote(clientId: string, form: FormData) {
  const { token } = await requireAdmin();
  const body = String(form.get("body") ?? "").trim().slice(0, 5000);
  const kind = ["note", "call", "message", "meeting"].includes(String(form.get("kind"))) ? String(form.get("kind")) : "note";
  if (!UUID.test(clientId) || !body) return;
  const res = await sb("/rest/v1/client_notes", { token, method: "POST", body: JSON.stringify({ client_id: clientId, kind, body }) });
  if (!res.ok) throw new Error("Eslatma saqlanmadi");
  revalidatePath(`/admin/clients/${clientId}`);
}

export async function deleteClientNote(clientId: string, noteId: string) {
  const { token } = await requireAdmin();
  if (!UUID.test(clientId) || !UUID.test(noteId)) return;
  await sb(`/rest/v1/client_notes?id=eq.${noteId}&client_id=eq.${clientId}`, { token, method: "DELETE" });
  revalidatePath(`/admin/clients/${clientId}`);
}

// CRM: teglar, muhimlik va qayta bog'lanish sanasi
export async function saveClientMeta(clientId: string, form: FormData) {
  const { token } = await requireAdmin();
  if (!UUID.test(clientId)) return;
  const tags = [...new Set(String(form.get("tags") ?? "").split(",").map((t) => t.trim().slice(0, 30)).filter(Boolean))].slice(0, 12);
  const follow = String(form.get("follow_up") ?? "");
  const row = { tags, is_important: form.get("is_important") === "on", follow_up_at: follow ? new Date(`${follow}T09:00:00+05:00`).toISOString() : null };
  const res = await sb(`/rest/v1/clients?id=eq.${clientId}`, { token, method: "PATCH", body: JSON.stringify(row) });
  if (!res.ok) throw new Error("Saqlanmadi");
  revalidatePath(`/admin/clients/${clientId}`);
}

export async function markNotificationsRead() {
  const { token } = await requireAdmin();
  await sb("/rest/v1/notifications?read_at=is.null", { token, method: "PATCH", body: JSON.stringify({ read_at: new Date().toISOString() }) });
  revalidatePath("/admin", "layout");
}

// ⌘K qidiruv: buyurtma va mijozlar
export type Hit = { href: string; title: string; sub: string };
export async function adminSearch(q: string): Promise<Hit[]> {
  const { token } = await requireAdmin();
  const term = q.replace(/[,()*%\\:"]/g, " ").trim().slice(0, 60);
  if (term.length < 2) return [];
  const f = (cols: string[]) => encodeURIComponent(`(${cols.map((c) => `${c}.ilike.*${term}*`).join(",")})`);
  const [o, c] = await Promise.all([
    sb(`/rest/v1/orders?select=id,order_number,name,status&or=${f(["order_number", "name", "phone"])}&limit=6`, { token }),
    sb(`/rest/v1/clients?select=id,name,phone&or=${f(["name", "phone", "email"])}&limit=6`, { token }),
  ]);
  const orders = o.ok ? ((await o.json()) as { id: string; order_number: string; name: string; status: string }[]) : [];
  const clients = c.ok ? ((await c.json()) as { id: string; name: string; phone: string }[]) : [];
  return [
    ...orders.map((r) => ({ href: `/admin/orders/${r.id}`, title: `${r.order_number} · ${r.name}`, sub: r.status })),
    ...clients.map((r) => ({ href: `/admin/clients/${r.id}`, title: r.name, sub: r.phone })),
  ];
}

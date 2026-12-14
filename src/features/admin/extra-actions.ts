"use server";
import { cleanMusic } from "@/lib/music";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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

// ---- Sayt rejimi: texnik ishlar va e'lon bannerii ----
export async function saveFlags(form: FormData) {
  const { token } = await requireAdmin();
  const url = String(form.get("announcement_url") ?? "").trim().slice(0, 300);
  const value = {
    maintenance: form.get("maintenance") === "on",
    announcement: String(form.get("announcement") ?? "").trim().slice(0, 200),
    announcement_url: /^(https:\/\/|\/)/.test(url) && !url.startsWith("//") ? url : "",
  };
  const res = await sb("/rest/v1/site_settings?on_conflict=key,scope", { token, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: "flags", scope: "published", value }) });
  if (!res.ok) throw new Error("Saqlanmadi");
  revalidatePath("/", "layout");
  redirect("/admin/site-mode?saved=1");
}

// ---- Sayt musiqasi ----
export async function saveMusic(form: FormData) {
  const { token } = await requireAdmin();
  const value = cleanMusic({
    enabled: form.get("enabled") === "on", url: String(form.get("link") ?? "").trim() || String(form.get("url") ?? "").trim(), title: String(form.get("title") ?? "").trim(),
    volume: Number(form.get("volume")), loop: form.get("loop") === "on", fade: form.get("fade") === "on",
    mode: form.get("mode") === "manual" ? "manual" : "auto", position: form.get("position") === "right" ? "right" : "left",
  });
  const res = await sb("/rest/v1/site_settings?on_conflict=key,scope", { token, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: "music", scope: "published", value }) });
  if (!res.ok) throw new Error("Saqlanmadi");
  revalidatePath("/", "layout");
  redirect("/admin/music?saved=1");
}

// ---- Vazifalar: tez qo'shish va bajarildi belgisi ----
export async function quickTask(form: FormData) {
  const { token } = await requireAdmin();
  const title = String(form.get("title") ?? "").trim().slice(0, 200);
  const due = String(form.get("due") ?? "");
  if (!title) return;
  const row = { title, due_at: /^\d{4}-\d{2}-\d{2}$/.test(due) ? new Date(`${due}T18:00:00+05:00`).toISOString() : null };
  const res = await sb("/rest/v1/tasks", { token, method: "POST", body: JSON.stringify(row) });
  if (!res.ok) throw new Error("Vazifa saqlanmadi");
  revalidatePath("/admin");
}

export async function toggleTask(id: string, done: boolean) {
  const { token } = await requireAdmin();
  if (!UUID.test(id)) return;
  await sb(`/rest/v1/tasks?id=eq.${id}`, { token, method: "PATCH", body: JSON.stringify({ status: done ? "done" : "todo" }) });
  revalidatePath("/admin");
}

// ---- Buyurtmalar: bir nechtasining holatini birdan o'zgartirish ----
export async function bulkSetStatus(form: FormData) {
  await requireAdmin();
  const status = String(form.get("status") ?? "");
  const ids = form.getAll("ids").map(String).filter((x) => UUID.test(x)).slice(0, 50);
  if (!ids.length || !status) return;
  const { changeOrderStatus } = await import("./actions");
  for (const id of ids) await changeOrderStatus(id, status);
}

"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Bloklash: jadvalga yozadi (buyurtma va kirish to'xtaydi) va Supabase'da hisobni ham "ban" qiladi.
export async function blockUser(id: string, form: FormData) {
  const admin = await requireAdmin();
  if (!UUID.test(id) || id === admin.id) return;
  const reason = String(form.get("reason") ?? "").slice(0, 300) || null;
  await sb("/rest/v1/blocked_users?on_conflict=user_id", { token: admin.token, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ user_id: id, reason }) });
  await sb(`/auth/v1/admin/users/${id}`, { service: true, method: "PUT", body: JSON.stringify({ ban_duration: "876000h" }) });
  revalidatePath("/admin/users");
}

export async function unblockUser(id: string) {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return;
  await sb(`/rest/v1/blocked_users?user_id=eq.${id}`, { token: admin.token, method: "DELETE" });
  await sb(`/auth/v1/admin/users/${id}`, { service: true, method: "PUT", body: JSON.stringify({ ban_duration: "none" }) });
  revalidatePath("/admin/users");
}

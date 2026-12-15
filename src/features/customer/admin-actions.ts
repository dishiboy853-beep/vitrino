"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { notifyAdmins } from "@/lib/telegram";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BLOCK_DAYS: Record<string, number | null> = { "1": 1, "7": 7, "30": 30, forever: null };

async function ban(id: string, duration: string) {
  return sb(`/auth/v1/admin/users/${id}`, { service: true, method: "PUT", body: JSON.stringify({ ban_duration: duration }) });
}

// Bloklash: sabab + muddat (1 / 7 / 30 kun yoki doimiy). Muddat tugagach blok o'zi bekor bo'ladi.
export async function blockUser(id: string, form: FormData) {
  const admin = await requireAdmin();
  if (!UUID.test(id) || id === admin.id) return;
  const reason = String(form.get("reason") ?? "").trim().slice(0, 300) || null;
  const key = String(form.get("days") ?? "forever");
  const days = key in BLOCK_DAYS ? BLOCK_DAYS[key] : null;
  const until = days ? new Date(Date.now() + days * 86400_000).toISOString() : null;
  const row = { user_id: id, reason, until };
  let res = await sb("/rest/v1/blocked_users?on_conflict=user_id", { token: admin.token, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(row) });
  if (!res.ok && !until) res = await sb("/rest/v1/blocked_users?on_conflict=user_id", { token: admin.token, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ user_id: id, reason }) });
  if (!res.ok) throw new Error("Bloklanmadi. 0009 SQL ni ishga tushirganingizni tekshiring.");
  await ban(id, days ? `${days * 24}h` : "876000h");
  revalidatePath("/admin/users"); revalidatePath(`/admin/users/${id}`);
}

export async function unblockUser(id: string) {
  const admin = await requireAdmin();
  if (!UUID.test(id)) return;
  await sb(`/rest/v1/blocked_users?user_id=eq.${id}`, { token: admin.token, method: "DELETE" });
  await ban(id, "none");
  revalidatePath("/admin/users"); revalidatePath(`/admin/users/${id}`);
}

// Hammasini blokdan chiqarish (yoki faqat muddati o'tganlarni tozalash)
export async function unblockAll(form: FormData) {
  const admin = await requireAdmin();
  const onlyExpired = form.get("expired") === "1";
  const res = await sb("/rest/v1/blocked_users?select=user_id,until&limit=200", { token: admin.token });
  const rows = res.ok ? ((await res.json()) as { user_id: string; until?: string | null }[]) : [];
  const targets = rows.filter((r) => !onlyExpired || (r.until && new Date(r.until) <= new Date()));
  for (const r of targets) {
    await sb(`/rest/v1/blocked_users?user_id=eq.${r.user_id}`, { token: admin.token, method: "DELETE" });
    await ban(r.user_id, "none");
  }
  revalidatePath("/admin/users");
  redirect(`/admin/users?done=${targets.length}`);
}

// Mijozga ogohlantirish/xabar yuboradi: u kabinetida ko'radi
export async function warnUser(id: string, form: FormData) {
  await requireAdmin();
  const body = String(form.get("body") ?? "").trim().slice(0, 500);
  const kind = form.get("kind") === "info" ? "info" : "warning";
  if (!UUID.test(id) || !body) return;
  const res = await sb("/rest/v1/user_notices", { service: true, method: "POST", body: JSON.stringify({ user_id: id, kind, body }) });
  if (!res.ok) throw new Error("Yuborilmadi. 0009 SQL ni ishga tushiring.");
  revalidatePath(`/admin/users/${id}`);
  redirect(`/admin/users/${id}?sent=1`);
}

export async function deleteNotice(userId: string, noticeId: string) {
  await requireAdmin();
  if (!UUID.test(userId) || !UUID.test(noticeId)) return;
  await sb(`/rest/v1/user_notices?id=eq.${noticeId}&user_id=eq.${userId}`, { service: true, method: "DELETE" });
  revalidatePath(`/admin/users/${userId}`);
}

// Sharhni tasdiqlash / yashirish / o'chirish
export async function moderateReview(userId: string, action: string) {
  await requireAdmin();
  if (!UUID.test(userId)) return;
  const q = `/rest/v1/reviews?user_id=eq.${userId}`;
  if (action === "delete") await sb(q, { service: true, method: "DELETE" });
  else if (action === "publish" || action === "hide") await sb(q, { service: true, method: "PATCH", body: JSON.stringify({ is_published: action === "publish" }) });
  revalidatePath(`/admin/users/${userId}`); revalidatePath("/", "layout");
}

// Hisobni butunlay o'chirish (email'ni yozib tasdiqlash shart). Buyurtmalar saqlanadi (user_id bo'shaydi).
export async function deleteAccount(id: string, form: FormData) {
  const admin = await requireAdmin();
  if (!UUID.test(id) || id === admin.id) return;
  const res = await sb(`/auth/v1/admin/users/${id}`, { service: true });
  const u = res.ok ? ((await res.json()) as { email?: string }) : null;
  if (!u || String(form.get("confirm") ?? "").trim().toLowerCase() !== (u.email ?? "").toLowerCase()) redirect(`/admin/users/${id}?err=confirm`);
  const del = await sb(`/auth/v1/admin/users/${id}`, { service: true, method: "DELETE" });
  if (!del.ok) redirect(`/admin/users/${id}?err=delete`);
  await notifyAdmins(`🗑 Foydalanuvchi hisobi o‘chirildi: ${u?.email ?? id}`);
  revalidatePath("/admin/users");
  redirect("/admin/users?deleted=1");
}

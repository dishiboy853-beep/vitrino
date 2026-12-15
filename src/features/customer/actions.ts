"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { allow } from "@/lib/auth";
import { C_ACCESS, C_REFRESH, getCustomer } from "@/lib/customer";
import { sb } from "@/lib/supabase";
import { notifyAdmins } from "@/lib/telegram";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function customerLogout() {
  const jar = await cookies();
  const token = jar.get(C_ACCESS)?.value;
  if (token) await sb("/auth/v1/logout", { method: "POST", token }).catch(() => null);
  jar.delete(C_ACCESS); jar.delete(C_REFRESH);
  redirect("/order");
}

// Sevimlilar: true = qo'shildi, false = olib tashlandi, null = ruxsat yo'q
export async function toggleFavorite(kind: string, itemId: string): Promise<boolean | null> {
  const c = await getCustomer();
  if (!c || c.blocked || !["project", "media"].includes(kind) || !UUID.test(itemId)) return null;
  const q = `user_id=eq.${c.id}&kind=eq.${kind}&item_id=eq.${itemId}`;
  const found = await sb(`/rest/v1/favorites?select=item_id&${q}`, { service: true });
  if (!found.ok) return null;
  const has = ((await found.json()) as unknown[]).length > 0;
  const res = has
    ? await sb(`/rest/v1/favorites?${q}`, { service: true, method: "DELETE" })
    : await sb("/rest/v1/favorites", { service: true, method: "POST", body: JSON.stringify({ user_id: c.id, kind, item_id: itemId }) });
  if (!res.ok) return null;
  revalidatePath("/account");
  return !has;
}

export type ChatState = { error?: string; ok?: boolean };

// Mijoz FAQAT o'z buyurtmasiga yozadi (egalik bazadan tekshiriladi).
export async function sendCustomerMessage(orderId: string, _: ChatState, form: FormData): Promise<ChatState> {
  const c = await getCustomer();
  if (!c) return { error: "Avval hisobingizga kiring." };
  if (c.blocked) return { error: "Hisobingiz bloklangan." };
  const body = String(form.get("body") ?? "").trim();
  if (!UUID.test(orderId) || body.length < 1 || body.length > 2000) return { error: "Xabar 1–2000 belgi bo‘lsin." };
  if (!(await allow(`chat:${c.id}`, 20, 600))) return { error: "Juda ko‘p xabar. Biroz kuting." };
  const own = await sb(`/rest/v1/orders?select=id,order_number&id=eq.${orderId}&user_id=eq.${c.id}`, { service: true });
  const order = own.ok ? ((await own.json()) as { id: string; order_number: string }[])[0] : undefined;
  if (!order) return { error: "Buyurtma topilmadi." };
  const res = await sb("/rest/v1/order_messages", { service: true, method: "POST", body: JSON.stringify({ order_id: orderId, sender: "customer", body }) });
  if (!res.ok) return { error: "Xabar yuborilmadi." };
  await sb("/rest/v1/notifications", { service: true, method: "POST", body: JSON.stringify({ title: "Mijozdan yangi xabar", body: order.order_number, link: `/admin/orders/${orderId}` }) });
  await notifyAdmins(`💬 ${order.order_number}: ${body.slice(0, 300)}`);
  revalidatePath(`/account/orders/${orderId}`);
  return { ok: true };
}

export type ReviewState = { error?: string; ok?: boolean };

// Ro'yxatdan o'tgan mijoz sharh yozadi. Admin tasdiqlamaguncha saytda ko'rinmaydi.
// Har bir mijozda bitta sharh bor: qayta yozsa yangilanadi va yana tasdiqlanadi.
export async function submitReview(_: ReviewState, form: FormData): Promise<ReviewState> {
  const c = await getCustomer();
  if (!c) return { error: "Avval hisobingizga kiring." };
  if (c.blocked) return { error: "Hisobingiz bloklangan." };
  const rating = Number(form.get("rating"));
  const body = String(form.get("body") ?? "").trim();
  const role = String(form.get("role") ?? "").trim().slice(0, 60) || null;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Bahoni tanlang (1–5 yulduz)." };
  if (body.length < 10 || body.length > 600) return { error: "Sharh 10–600 belgi bo‘lsin." };
  if (!(await allow(`review:${c.id}`, 5, 3600))) return { error: "Juda ko‘p urinish. Keyinroq yozing." };
  const name = c.name.trim() || (c.email ?? "Mijoz").split("@")[0] || "Mijoz";
  const res = await sb("/rest/v1/reviews?on_conflict=user_id", {
    service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: c.id, author_name: name.slice(0, 80), author_role: role, body, rating, is_published: false, updated_at: new Date().toISOString() }),
  });
  if (!res.ok) return { error: "Saqlanmadi. Administrator 0009 SQL ni ishga tushirganini tekshirsin." };
  await sb("/rest/v1/notifications", { service: true, method: "POST", body: JSON.stringify({ title: "Yangi sharh tasdiqni kutmoqda", body: `${name}: ${"★".repeat(rating)}`, link: "/admin/reviews" }) });
  await notifyAdmins(`⭐ Yangi sharh (${rating}/5) — ${name}: ${body.slice(0, 200)}\nTasdiqlash: admin → Sharhlar`);
  revalidatePath("/account");
  return { ok: true };
}

export async function markNoticeRead(id: string) {
  const c = await getCustomer();
  if (!c || !UUID.test(id)) return;
  await sb(`/rest/v1/user_notices?id=eq.${id}&user_id=eq.${c.id}`, { service: true, method: "PATCH", body: JSON.stringify({ read_at: new Date().toISOString() }) });
  revalidatePath("/account");
}

import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import { sb } from "./supabase";

export const C_ACCESS = "vc_access";
export const C_REFRESH = "vc_refresh";
export const SOCIAL = ["google", "apple"] as const;
// Foydalanuvchi Google/Apple identity'siga ega bo'lsa mijoz. Avval email bilan ochilgan hisob (masalan admin) keyin
// Google bilan bog'lansa ham, app_metadata.provider "email" qoladi — shuning uchun providers ro'yxatiga qaraymiz.
export function socialProvider(meta?: { provider?: string; providers?: string[] }): string | null {
  const all = [meta?.provider, ...(meta?.providers ?? [])];
  return (SOCIAL as readonly string[]).find((x) => all.includes(x)) ?? null;
}
export const appleEnabled = () => process.env.NEXT_PUBLIC_APPLE_LOGIN === "1";

export type Customer = { id: string; email: string | null; name: string; avatar: string | null; since: string | null; provider: string; blocked: boolean; unavailable: boolean };

// Mijoz faqat Google/Apple orqali kirgan bo'lsa tan olinadi. Bloklanganlik har safar bazadan tekshiriladi.
// Tekshiruv ishlamasa, xavfsizlik uchun bloklangan deb hisoblanadi.
// cache(): bir so'rov ichida bir necha marta chaqirilsa ham bazaga bir marta boradi (tezroq).
export const getCustomer = cache(async (): Promise<Customer | null> => {
  const token = (await cookies()).get(C_ACCESS)?.value;
  if (!token) return null;
  try {
    const res = await sb("/auth/v1/user", { token });
    if (!res.ok) return null;
    const u = (await res.json()) as { id: string; email?: string; created_at?: string; app_metadata?: { provider?: string; providers?: string[] }; user_metadata?: { full_name?: string; name?: string; avatar_url?: string; picture?: string; custom_avatar?: string } };
    const provider = socialProvider(u.app_metadata);
    if (!provider) return null;
    let b = await sb(`/rest/v1/blocked_users?select=user_id,until&user_id=eq.${u.id}`, { service: true });
    // 0009 SQL hali ishga tushmagan bo'lsa (until ustuni yo'q) — eski usulda tekshiramiz
    if (!b.ok) b = await sb(`/rest/v1/blocked_users?select=user_id&user_id=eq.${u.id}`, { service: true });
    // Jadval yo'q (SQL ishga tushirilmagan) bo'lsa: xavfsizlik uchun yopiq, lekin "bloklangan" deb aytilmaydi.
    const unavailable = !b.ok;
    // until bo'sh = doimiy blok; kelajakdagi sana = muddatli blok; o'tib ketgan sana = blok tugagan
    const blocked = unavailable || ((await b.json()) as { until: string | null }[]).some((r) => !r.until || new Date(r.until) > new Date());
    const pic = u.user_metadata?.custom_avatar || u.user_metadata?.avatar_url || u.user_metadata?.picture || "";
    return { id: u.id, email: u.email ?? null, name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? "", avatar: /^https:\/\//.test(pic) ? pic : null, since: u.created_at ?? null, provider, blocked, unavailable };
  } catch {
    return null;
  }
});

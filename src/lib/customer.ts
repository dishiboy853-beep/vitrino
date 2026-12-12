import "server-only";
import { cookies } from "next/headers";
import { sb } from "./supabase";

export const C_ACCESS = "vc_access";
export const C_REFRESH = "vc_refresh";
export const SOCIAL = ["google", "apple"] as const;
export const appleEnabled = () => process.env.NEXT_PUBLIC_APPLE_LOGIN === "1";

export type Customer = { id: string; email: string | null; name: string; provider: string; blocked: boolean };

// Mijoz faqat Google/Apple orqali kirgan bo'lsa tan olinadi. Bloklanganlik har safar bazadan tekshiriladi.
// Tekshiruv ishlamasa, xavfsizlik uchun bloklangan deb hisoblanadi.
export async function getCustomer(): Promise<Customer | null> {
  const token = (await cookies()).get(C_ACCESS)?.value;
  if (!token) return null;
  try {
    const res = await sb("/auth/v1/user", { token });
    if (!res.ok) return null;
    const u = (await res.json()) as { id: string; email?: string; app_metadata?: { provider?: string }; user_metadata?: { full_name?: string; name?: string } };
    const provider = u.app_metadata?.provider ?? "";
    if (!(SOCIAL as readonly string[]).includes(provider)) return null;
    const b = await sb(`/rest/v1/blocked_users?select=user_id&user_id=eq.${u.id}`, { service: true });
    const blocked = !b.ok || ((await b.json()) as unknown[]).length > 0;
    return { id: u.id, email: u.email ?? null, name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? "", provider, blocked };
  } catch {
    return null;
  }
}

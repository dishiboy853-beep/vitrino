import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { sb } from "./supabase";

export const ACCESS = "vt_access";
export const REFRESH = "vt_refresh";
export const cookieOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };

// cache(): layout va sahifa ikkalasi so'raganda ham tekshiruv bir marta bajariladi.
export const getAdmin = cache(async () => {
  const token = (await cookies()).get(ACCESS)?.value;
  if (!token) return null;
  const userRes = await sb("/auth/v1/user", { token });
  if (!userRes.ok) return null;
  // Rol har safar bazadan tekshiriladi.
  const role = await sb("/rest/v1/rpc/is_admin", { token, method: "POST", body: "{}" });
  if (!role.ok || (await role.json()) !== true) return null;
  const user = (await userRes.json()) as { id: string; email: string };
  return { ...user, token };
});

export async function requireAdmin() {
  return (await getAdmin()) ?? redirect("/admin/login");
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

// Cheklov ishlamasa, xavfsizlik uchun rad etamiz.
export async function allowStatus(key: string, max: number, seconds: number) {
  try {
    const res = await sb("/rest/v1/rpc/check_rate_limit", { service: true, method: "POST", body: JSON.stringify({ p_key: key, p_max: max, p_window_seconds: seconds }) });
    const ok = res.ok && (await res.json()) === true;
    return { ok, status: res.status };
  } catch { return { ok: false, status: 0 }; }
}
export async function allow(key: string, max: number, seconds: number) { return (await allowStatus(key, max, seconds)).ok; }

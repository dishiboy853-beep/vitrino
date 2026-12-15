"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS, REFRESH, allow, allowStatus, clientIp, cookieOptions, getAdmin } from "@/lib/auth";
import { isConfigured, sb } from "@/lib/supabase";
import { recordDevice } from "@/lib/devices";

export async function login(_: string, form: FormData): Promise<string> {
  if (!isConfigured()) return "Supabase sozlanmagan. .env.local faylini to‘ldiring.";
  const rate = await allowStatus(`login:${await clientIp()}`, 5, 900);
  if (!rate.ok) return rate.status === 200 ? "Urinishlar ko‘p. 15 daqiqadan keyin qayta urinib ko‘ring." : `Bazaga ulanishda xato (kod ${rate.status}). Vercel o‘zgaruvchilarini tekshiring.`;
  const res = await sb("/auth/v1/token?grant_type=password", {
    method: "POST", body: JSON.stringify({ email: String(form.get("email")), password: String(form.get("password")) }),
  });
  if (!res.ok) return "Email yoki parol noto‘g‘ri.";
  const s = await res.json();
  const jar = await cookies();
  jar.set(ACCESS, s.access_token, { ...cookieOptions, maxAge: s.expires_in - 30 });
  jar.set(REFRESH, s.refresh_token, { ...cookieOptions, ...(form.get("remember") ? { maxAge: 60 * 60 * 24 * 30 } : {}) });
  if (!(await getAdmin())) {
    jar.delete(ACCESS); jar.delete(REFRESH);
    return "Email yoki parol noto‘g‘ri.";
  }
  await recordDevice();
  redirect("/admin");
}

export async function logout() {
  const admin = await getAdmin();
  if (admin) await sb("/auth/v1/logout", { method: "POST", token: admin.token });
  const jar = await cookies();
  jar.delete(ACCESS); jar.delete(REFRESH);
  redirect("/admin/login");
}

export async function requestReset(_: string, form: FormData): Promise<string> {
  if (!isConfigured()) return "Supabase sozlanmagan.";
  if (!(await allow(`reset:${await clientIp()}`, 3, 900))) return "Urinishlar ko‘p. Keyinroq qayta urinib ko‘ring.";
  const back = `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/admin/reset`;
  await sb(`/auth/v1/recover?redirect_to=${encodeURIComponent(back)}`, { method: "POST", body: JSON.stringify({ email: String(form.get("email")) }) });
  // Email mavjudligini oshkor qilmaymiz.
  return "Agar email ro‘yxatda bo‘lsa, tiklash havolasi yuborildi.";
}

// Tiklash havolasidagi token yoki joriy sessiya bilan parolni almashtiradi.
export async function changePassword(_: string, form: FormData): Promise<string> {
  const password = String(form.get("password") ?? "");
  if (password.length < 12) return "Parol kamida 12 belgi bo‘lsin.";
  const token = String(form.get("token") ?? "") || (await getAdmin())?.token;
  if (!token) return "Havola eskirgan. Qaytadan so‘rang.";
  const res = await sb("/auth/v1/user", { method: "PUT", token, body: JSON.stringify({ password }) });
  return res.ok ? "Parol almashtirildi ✅" : "Parol almashtirilmadi. Boshqa parol tanlang.";
}

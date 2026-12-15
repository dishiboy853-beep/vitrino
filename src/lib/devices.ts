import "server-only";
import { cookies, headers } from "next/headers";
import { getAdmin, clientIp } from "./auth";
import { sb } from "./supabase";

export const DEV_COOKIE = "vt_dev";
export function describe(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Noma’lum OS";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Brauzer";
  return `${br} · ${os}`;
}
const hint = (ip: string) => (ip.includes(":") ? ip.split(":").slice(0, 3).join(":") + ":…" : ip.split(".").slice(0, 2).join(".") + ".x.x");

// Admin muvaffaqiyatli kirganda qurilmani yozadi (cookie orqali bir xil qurilma takrorlanmaydi).
export async function recordDevice() {
  try {
    const admin = await getAdmin(); if (!admin) return;
    const jar = await cookies();
    let id = jar.get(DEV_COOKIE)?.value;
    if (!id || !/^[a-f0-9]{32}$/.test(id)) { id = crypto.randomUUID().replace(/-/g, ""); jar.set(DEV_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 }); }
    const ua = (await headers()).get("user-agent") ?? "";
    const cur = await sb(`/rest/v1/admin_devices?select=logins&device_id=eq.${id}`, { service: true });
    const [row] = cur.ok ? ((await cur.json()) as { logins: number }[]) : [];
    const body = { device_id: id, admin_id: admin.id, label: describe(ua).slice(0, 120), ip_hint: hint(await clientIp()), logins: (row?.logins ?? 0) + 1, last_seen: new Date().toISOString() };
    await sb("/rest/v1/admin_devices?on_conflict=device_id", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(body) });
  } catch { /* qurilmani yozish kirishni to'xtatmasligi kerak */ }
}

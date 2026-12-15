import "server-only";
import { cookies } from "next/headers";
import { ACCESS, REFRESH, cookieOptions } from "./auth";
import { sb } from "./supabase";

export const WA_COOKIE = "vt_wa";
export function rp() {
  const u = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000");
  return { rpID: u.hostname, origin: u.origin, rpName: "VITRINO" };
}

// Bir martalik challenge: bazada saqlanadi, cookie faqat id'ni ushlaydi, ishlatilgach o'chadi (5 daqiqa).
export async function saveChallenge(kind: "register" | "login", challenge: string, adminId?: string) {
  const r = await sb("/rest/v1/webauthn_challenges", { service: true, method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ kind, challenge, admin_id: adminId ?? null }) });
  if (!r.ok) return false;
  const [row] = (await r.json()) as { id: string }[];
  (await cookies()).set(WA_COOKIE, row.id, { ...cookieOptions, maxAge: 300 });
  return true;
}
export async function takeChallenge(kind: "register" | "login"): Promise<{ challenge: string; admin_id: string | null } | null> {
  const jar = await cookies(); const id = jar.get(WA_COOKIE)?.value;
  jar.delete(WA_COOKIE);
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await sb(`/rest/v1/webauthn_challenges?id=eq.${id}&kind=eq.${kind}&created_at=gte.${new Date(Date.now() - 300_000).toISOString()}`, { service: true, method: "DELETE", headers: { Prefer: "return=representation" } });
  const [row] = r.ok ? ((await r.json()) as { challenge: string; admin_id: string | null }[]) : [];
  return row ?? null;
}

// Parolsiz sessiya: GoTrue admin API bilan bir martalik token yaratib, almashtiramiz (email yuborilmaydi).
export async function startSession(adminId: string): Promise<boolean> {
  const u = await sb(`/auth/v1/admin/users/${adminId}`, { service: true });
  if (!u.ok) return false;
  const { email } = (await u.json()) as { email?: string };
  if (!email) return false;
  const g = await sb("/auth/v1/admin/generate_link", { service: true, method: "POST", body: JSON.stringify({ type: "magiclink", email }) });
  if (!g.ok) return false;
  const link = (await g.json()) as { hashed_token?: string; properties?: { hashed_token?: string } };
  const th = link.hashed_token ?? link.properties?.hashed_token;
  if (!th) return false;
  const v = await sb("/auth/v1/verify", { method: "POST", body: JSON.stringify({ type: "magiclink", token_hash: th }) });
  if (!v.ok) return false;
  const s = (await v.json()) as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!s.access_token || !s.refresh_token) return false;
  // Faqat haqiqiy admin sessiyasi saqlanadi
  const role = await sb("/rest/v1/rpc/is_admin", { token: s.access_token, method: "POST", body: "{}" });
  if (!role.ok || (await role.json()) !== true) return false;
  const jar = await cookies();
  jar.set(ACCESS, s.access_token, { ...cookieOptions, maxAge: (s.expires_in ?? 3600) - 30 });
  jar.set(REFRESH, s.refresh_token, { ...cookieOptions, maxAge: 60 * 60 * 24 * 30 });
  return true;
}

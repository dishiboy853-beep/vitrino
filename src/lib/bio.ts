import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { cookieOptions } from "./auth";
import { decrypt, encrypt } from "./bf";
import { sb } from "./supabase";

export const BIO_COOKIE = "vt_bio";
export const FACE_MAX = 0.45;         // Evklid masofasi (kichik = o'xshash)
const secret = () => `bio:${process.env.BF_ENCRYPTION_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`;
const mac = (s: string) => createHmac("sha256", secret()).update(s).digest("base64url");

// Bosqich belgisi: imzolangan, 5 daqiqalik, httpOnly cookie. stage: 1=yuz o'tdi, 2=passkey o'tdi
export async function setStage(adminId: string, stage: 1 | 2) {
  const p = Buffer.from(JSON.stringify({ a: adminId, s: stage, e: Date.now() + 300_000 })).toString("base64url");
  (await cookies()).set(BIO_COOKIE, `${p}.${mac(p)}`, { ...cookieOptions, maxAge: 300 });
}
export async function getStage(): Promise<{ a: string; s: 1 | 2 } | null> {
  const v = (await cookies()).get(BIO_COOKIE)?.value; if (!v) return null;
  const [p, m] = v.split("."); if (!p || !m) return null;
  const a = Buffer.from(m), b = Buffer.from(mac(p)); if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try { const o = JSON.parse(Buffer.from(p, "base64url").toString()) as { a: string; s: 1 | 2; e: number }; return o.e > Date.now() ? { a: o.a, s: o.s } : null; } catch { return null; }
}
export async function clearStage() { (await cookies()).delete(BIO_COOKIE); }

export type Voice = { v: number[]; thr: number };
type Row = { admin_id: string; face: string | null; voice: string | null };
export async function bioRows(adminId?: string): Promise<{ admin_id: string; face: number[] | null; voice: Voice | null }[]> {
  const r = await sb(`/rest/v1/admin_biometrics?select=admin_id,face,voice${adminId ? `&admin_id=eq.${adminId}` : ""}`, { service: true });
  if (!r.ok) return [];
  const j = await r.json().catch(() => []);
  return (Array.isArray(j) ? (j as Row[]) : []).map((x) => {
    const f = x.face ? decrypt(x.face) : null, v = x.voice ? decrypt(x.voice) : null;
    return { admin_id: x.admin_id, face: f ? (JSON.parse(f) as number[]) : null, voice: v ? (JSON.parse(v) as Voice) : null };
  });
}
export async function saveBio(adminId: string, patch: { face?: number[] | null; voice?: Voice | null }) {
  const body: Record<string, unknown> = { admin_id: adminId, updated_at: new Date().toISOString() };
  if ("face" in patch) body.face = patch.face ? encrypt(JSON.stringify(patch.face)) : null;
  if ("voice" in patch) body.voice = patch.voice ? encrypt(JSON.stringify(patch.voice)) : null;
  const r = await sb("/rest/v1/admin_biometrics?on_conflict=admin_id", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(body) });
  return r.ok;
}

export const isVec = (x: unknown, n: number): x is number[] => Array.isArray(x) && x.length === n && x.every((v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e3);
export const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
export const cosine = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return d / (Math.sqrt(x * y) || 1); };

import { NextResponse, type NextRequest } from "next/server";
import { C_ACCESS, C_REFRESH, socialProvider } from "@/lib/customer";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Google → VITRINO (Supabase domenisiz). Kod serverda almashtiriladi, id_token Supabase'ga beriladi.
export async function GET(req: NextRequest) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || req.nextUrl.origin;
  const fail = (why: string) => {
    const r = NextResponse.redirect(`${origin}/account?auth=error&why=${why}`);
    for (const c of ["vc_verifier", "vc_gstate", "vc_next"]) r.cookies.delete({ name: c, path: "/" });
    return r;
  };
  const id = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) return fail("sozlanmagan");
  const q = req.nextUrl.searchParams;
  if (q.get("error")) return fail(encodeURIComponent((q.get("error") ?? "").slice(0, 40).replace(/[^a-z0-9_]/gi, "")));
  const code = q.get("code"), state = q.get("state");
  const cState = req.cookies.get("vc_gstate")?.value, verifier = req.cookies.get("vc_verifier")?.value;
  if (!code) return fail("kod_yoq");
  if (!state || !cState || state !== cState || !verifier) return fail("state_xato");

  const tok = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: `${origin}/auth/google`, grant_type: "authorization_code", code_verifier: verifier }),
  }).catch(() => null);
  if (!tok?.ok) return fail("google_token");
  const { id_token } = (await tok.json().catch(() => ({}))) as { id_token?: string };
  if (!id_token) return fail("google_token");

  const res = await sb("/auth/v1/token?grant_type=id_token", { method: "POST", body: JSON.stringify({ provider: "google", id_token }) }).catch(() => null);
  if (!res) return fail("supabase_aloqa");
  if (!res.ok) return fail(`token_${res.status}`);
  const s = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number; user?: { app_metadata?: { provider?: string; providers?: string[] } } };
  if (!socialProvider(s.user?.app_metadata)) return fail("provider");

  const next = req.cookies.get("vc_next")?.value ?? "";
  const target = /^\/[A-Za-z0-9\-_/?=&.%]*$/.test(next) && !next.startsWith("//") ? next : "/account";
  const out = NextResponse.redirect(`${origin}${target}`);
  const o = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  out.cookies.set(C_ACCESS, s.access_token, { ...o, maxAge: s.expires_in - 30 });
  out.cookies.set(C_REFRESH, s.refresh_token, { ...o, maxAge: 60 * 60 * 24 * 30 });
  for (const c of ["vc_verifier", "vc_gstate", "vc_next"]) out.cookies.delete({ name: c, path: "/" });
  return out;
}

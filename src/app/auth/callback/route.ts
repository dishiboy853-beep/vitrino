import { NextResponse, type NextRequest } from "next/server";
import { C_ACCESS, C_REFRESH } from "@/lib/customer";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || req.nextUrl.origin;
  const fail = (why: string) => {
    const r = NextResponse.redirect(`${origin}/account?auth=error&why=${why}`);
    r.cookies.delete({ name: "vc_verifier", path: "/auth" });
    return r;
  };
  const code = req.nextUrl.searchParams.get("code");
  const verifier = req.cookies.get("vc_verifier")?.value;
  const providerError = req.nextUrl.searchParams.get("error_code") ?? req.nextUrl.searchParams.get("error");
  if (providerError) return fail(encodeURIComponent(providerError.slice(0, 40).replace(/[^a-z0-9_]/gi, "")));
  if (!code) return fail("kod_yoq");
  if (!verifier) return fail("cookie_yoq");

  const res = await sb("/auth/v1/token?grant_type=pkce", { method: "POST", body: JSON.stringify({ auth_code: code, code_verifier: verifier }) }).catch(() => null);
  if (!res) return fail("supabase_aloqa");
  if (!res.ok) return fail(`token_${res.status}`);
  const s = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number; user?: { app_metadata?: { provider?: string } } };
  if (!["google", "apple"].includes(s.user?.app_metadata?.provider ?? "")) return fail("provider");

  const next = req.cookies.get("vc_next")?.value ?? "";
  const target = /^\/[A-Za-z0-9\-_/?=&.%]*$/.test(next) && !next.startsWith("//") ? next : "/account";
  const out = NextResponse.redirect(`${origin}${target}`);
  out.cookies.delete({ name: "vc_next", path: "/auth" });
  const o = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  out.cookies.set(C_ACCESS, s.access_token, { ...o, maxAge: s.expires_in - 30 });
  out.cookies.set(C_REFRESH, s.refresh_token, { ...o, maxAge: 60 * 60 * 24 * 30 });
  out.cookies.delete({ name: "vc_verifier", path: "/auth" });
  return out;
}

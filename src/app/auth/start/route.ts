import { NextResponse, type NextRequest } from "next/server";
import { challengeOf, newVerifier } from "@/lib/pkce";
import { SUPABASE_URL, isConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const provider = req.nextUrl.searchParams.get("provider");
  const allowed = provider === "google" || (provider === "apple" && process.env.NEXT_PUBLIC_APPLE_LOGIN === "1");
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || req.nextUrl.origin;
  if (!allowed || !isConfigured()) return NextResponse.redirect(`${origin}/account?auth=error&why=sozlanmagan`);

  const verifier = newVerifier();
  const cookieO = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 };
  const nx = req.nextUrl.searchParams.get("next") ?? "";
  const nextSafe = /^\/[A-Za-z0-9\-_/?=&.%]*$/.test(nx) && !nx.startsWith("//") ? nx : "/account";
  // Google'ga to'g'ridan-to'g'ri (Supabase domenisiz): ruxsat oynasida sayt nomi ko'rinadi.
  if (provider === "google" && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    const state = newVerifier();
    const g = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    g.searchParams.set("client_id", process.env.GOOGLE_CLIENT_ID);
    g.searchParams.set("redirect_uri", `${origin}/auth/google`);
    g.searchParams.set("response_type", "code");
    g.searchParams.set("scope", "openid email profile");
    g.searchParams.set("state", state);
    g.searchParams.set("code_challenge", challengeOf(verifier));
    g.searchParams.set("code_challenge_method", "S256");
    g.searchParams.set("prompt", "select_account");
    const r = NextResponse.redirect(g);
    r.cookies.set("vc_gstate", state, cookieO); r.cookies.set("vc_verifier", verifier, cookieO); r.cookies.set("vc_next", nextSafe, cookieO);
    return r;
  }
  const url = new URL(`${SUPABASE_URL}/auth/v1/authorize`);
  url.searchParams.set("provider", provider);
  url.searchParams.set("redirect_to", `${origin}/auth/callback`);
  url.searchParams.set("code_challenge", challengeOf(verifier));
  url.searchParams.set("code_challenge_method", "s256");

  const next = req.nextUrl.searchParams.get("next") ?? "";
  const safeNext = /^\/[A-Za-z0-9\-_/?=&.%]*$/.test(next) && !next.startsWith("//") ? next : "/account";
  const res = NextResponse.redirect(url);
  res.cookies.set("vc_next", safeNext, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  res.cookies.set("vc_verifier", verifier, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 600 });
  return res;
}

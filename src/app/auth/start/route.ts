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
  const url = new URL(`${SUPABASE_URL}/auth/v1/authorize`);
  url.searchParams.set("provider", provider);
  url.searchParams.set("redirect_to", `${origin}/auth/callback`);
  url.searchParams.set("code_challenge", challengeOf(verifier));
  url.searchParams.set("code_challenge_method", "s256");

  const next = req.nextUrl.searchParams.get("next") ?? "";
  const safeNext = /^\/[A-Za-z0-9\-_/?=&.%]*$/.test(next) && !next.startsWith("//") ? next : "/account";
  const res = NextResponse.redirect(url);
  res.cookies.set("vc_next", safeNext, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth", maxAge: 600 });
  res.cookies.set("vc_verifier", verifier, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/auth", maxAge: 600 });
  return res;
}

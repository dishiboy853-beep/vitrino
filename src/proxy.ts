// Muddati tugagan sessiyalarni (admin va mijoz) yangilaydi. Ruxsat tekshiruvi sahifa va amallarda alohida bor.
import { NextResponse, type NextRequest } from "next/server";

const PAIRS: [string, string, number][] = [["vt_access", "vt_refresh", 60 * 60 * 24 * 7], ["vc_access", "vc_refresh", 60 * 60 * 24 * 30]];

export async function proxy(request: NextRequest) {
  // Supabase "Redirect URLs" ro'yxati noto'g'ri bo'lsa, Google'dan keyin bosh sahifaga ?code=... bilan qaytadi.
  // Shunda kirishni /auth/callback orqali yakunlaymiz.
  const p = request.nextUrl;
  if (p.pathname === "/" && p.searchParams.get("code") && request.cookies.get("vc_verifier")) {
    const to = new URL("/auth/callback", request.url);
    to.searchParams.set("code", p.searchParams.get("code")!);
    return NextResponse.redirect(to);
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return NextResponse.next();
  const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  const updates: [string, string, number][] = [];

  for (const [a, r, life] of PAIRS) {
    const refresh = request.cookies.get(r)?.value;
    if (request.cookies.get(a)?.value || !refresh) continue;
    const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: refresh }),
    }).catch(() => null);
    if (!res?.ok) continue;
    const s = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
    request.cookies.set(a, s.access_token);
    request.cookies.set(r, s.refresh_token);
    updates.push([a, s.access_token, s.expires_in - 30], [r, s.refresh_token, life]);
  }
  if (!updates.length) return NextResponse.next();
  const response = NextResponse.next({ request });
  for (const [name, value, maxAge] of updates) response.cookies.set(name, value, { ...options, maxAge });
  return response;
}

// Barcha sahifalar (statik fayllar va API dan tashqari): mijoz sessiyasi muddati tugasa o'zi yangilanadi.
export const config = { matcher: ["/((?!_next/|api/|auth/|favicon|.*\\..*).*)"] };

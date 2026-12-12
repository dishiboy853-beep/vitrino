// Muddati tugagan admin sessiyasini yangilaydi. Ruxsat tekshiruvi sahifa va amallarda alohida bor.
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  const access = request.cookies.get("vt_access")?.value;
  const refresh = request.cookies.get("vt_refresh")?.value;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (access || !refresh || !url || !key) return NextResponse.next();

  const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!res.ok) return NextResponse.next();
  const s = (await res.json()) as { access_token: string; refresh_token: string; expires_in: number };
  request.cookies.set("vt_access", s.access_token);
  request.cookies.set("vt_refresh", s.refresh_token);
  const response = NextResponse.next({ request });
  const options = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/" };
  response.cookies.set("vt_access", s.access_token, { ...options, maxAge: s.expires_in - 30 });
  response.cookies.set("vt_refresh", s.refresh_token, { ...options, maxAge: 60 * 60 * 24 * 7 });
  return response;
}

export const config = { matcher: ["/admin/:path*"] };

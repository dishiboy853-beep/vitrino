import { allow, clientIp } from "@/lib/auth";
import { isConfigured, sb } from "@/lib/supabase";

// Anonim ko'rishlar statistikasi: IP saqlanmaydi.
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (!isConfigured() || request.headers.get("sec-fetch-site") !== "same-origin") return done;
  const body = (await request.json().catch(() => null)) as { path?: unknown; referrer?: unknown; first?: unknown } | null;
  const path = body?.path;
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("/admin") || path.length > 500) return done;
  if (!(await allow(`view:${await clientIp()}`, 60, 60))) return done;
  let host: string | null = null;
  try { host = new URL(String(body?.referrer)).hostname; } catch {}
  const ua = request.headers.get("user-agent") ?? "";
  const device = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) ? "mobile" : "desktop";
  await sb("/rest/v1/analytics_events", { service: true, method: "POST", body: JSON.stringify({ event: "page_view", path, referrer_host: host, device }) });
  // Birinchi marta kelgan mehmon (brauzerda belgi yo'q edi) — alohida 'visit' hodisasi
  if (body?.first === true) await sb("/rest/v1/analytics_events", { service: true, method: "POST", body: JSON.stringify({ event: "visit", path, referrer_host: host, device }) });
  return done;
}

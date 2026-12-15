import { NextResponse } from "next/server";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Reklama bosilishini sanaydi va faqat admin kiritgan https havolaga yo'naltiradi (ochiq redirect yo'q).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const home = new URL("/", req.url);
  if (!UUID.test(id)) return NextResponse.redirect(home);
  const r = await sb(`/rest/v1/ads?select=link_url&id=eq.${id}`);
  const [ad] = r.ok ? ((await r.json()) as { link_url: string | null }[]) : [];
  if (!ad?.link_url || !/^https:\/\//i.test(ad.link_url)) return NextResponse.redirect(home);
  await sb("/rest/v1/rpc/ad_hit", { service: true, method: "POST", body: JSON.stringify({ p_id: id, p_kind: "click" }) }).catch(() => null);
  return NextResponse.redirect(ad.link_url, 302);
}

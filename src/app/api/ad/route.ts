import { NextResponse } from "next/server";
import { allow, clientIp } from "@/lib/auth";
import { sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Ko'rishlar: brauzer sessiyasida har bir baner uchun bir marta yuboriladi.
export async function POST(req: Request) {
  if (!(await allow(`adview:${await clientIp()}`, 60, 600))) return new NextResponse(null, { status: 204 });
  let ids: unknown; try { ids = (await req.json()).ids; } catch { return new NextResponse(null, { status: 204 }); }
  if (!Array.isArray(ids)) return new NextResponse(null, { status: 204 });
  await Promise.all(ids.filter((x): x is string => typeof x === "string" && UUID.test(x)).slice(0, 6).map((id) =>
    sb("/rest/v1/rpc/ad_hit", { service: true, method: "POST", body: JSON.stringify({ p_id: id, p_kind: "view" }) }).catch(() => null)));
  return new NextResponse(null, { status: 204 });
}

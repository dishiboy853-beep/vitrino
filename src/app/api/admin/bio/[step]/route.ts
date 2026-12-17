import { NextResponse } from "next/server";
import { allow, clientIp, getAdmin } from "@/lib/auth";
import { bioRows, clearStage, cosine, dist, FACE_MAX, getStage, isVec, saveBio, setStage } from "@/lib/bio";
import { recordDevice } from "@/lib/devices";
import { startSession } from "@/lib/passkey";

export const dynamic = "force-dynamic";
const J = (o: object, status = 200) => NextResponse.json(o, { status });
const FAIL = (m = "Tekshiruvdan o‘tmadi.") => J({ ok: false, message: m }, 400);

export async function POST(req: Request, { params }: { params: Promise<{ step: string }> }) {
  const { step } = await params;
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* bo'sh */ }

  // Kirish sahifasi: yuz tekshiruvi kerakmi? (hech narsa oshkor qilmaydi: faqat ha/yo'q)
  if (step === "status") {
    const rows = await bioRows();
    return J({ ok: true, face: rows.some((r) => r.face) });
  }

  // --- Ro'yxatga olish (faqat kirgan admin) ---
  if (step === "enroll-face" || step === "enroll-voice" || step === "clear" || step === "mine") {
    const a = await getAdmin(); if (!a) return J({ ok: false, message: "Avval kiring." }, 401);
    if (step === "mine") { const [r] = await bioRows(a.id); return J({ ok: true, face: !!r?.face, voice: !!r?.voice }); }
    if (step === "clear") return (await saveBio(a.id, { face: null, voice: null })) ? J({ ok: true }) : FAIL("Saqlanmadi.");
    if (step === "enroll-face") {
      if (!isVec(body.d, 128)) return FAIL("Yuz aniqlanmadi.");
      return (await saveBio(a.id, { face: body.d })) ? J({ ok: true }) : FAIL("Saqlanmadi.");
    }
    if (!isVec(body.v, 32) || typeof body.thr !== "number" || body.thr < 0.5 || body.thr > 0.99) return FAIL("Ovoz yaroqsiz.");
    return (await saveBio(a.id, { voice: { v: body.v, thr: body.thr } })) ? J({ ok: true }) : FAIL("Saqlanmadi.");
  }

  // --- 1-bosqich: yuz (kirishdan oldin, rate-limit bilan) ---
  if (step === "face-check") {
    if (!(await allow(`face:${await clientIp()}`, 10, 900))) return J({ ok: false, message: "Urinishlar ko‘p. Keyinroq urinib ko‘ring." }, 429);
    if (!isVec(body.d, 128)) return FAIL("Yuz aniqlanmadi.");
    let best: { id: string; d: number } | null = null;
    for (const r of await bioRows()) if (r.face) { const d = dist(r.face, body.d); if (!best || d < best.d) best = { id: r.admin_id, d }; }
    if (!best || best.d > FACE_MAX) return FAIL("Yuz tanilmadi.");
    await setStage(best.id, 1);
    return J({ ok: true });
  }

  // --- 3-bosqich: ovoz (passkey'dan keyin) ---
  if (step === "voice-check") {
    if (!(await allow(`voice:${await clientIp()}`, 8, 900))) return J({ ok: false, message: "Urinishlar ko‘p. Keyinroq urinib ko‘ring." }, 429);
    const st = await getStage();
    if (!st || st.s !== 2 || !isVec(body.v, 32)) return FAIL("Avval oldingi bosqichlardan o‘ting.");
    const [r] = await bioRows(st.a);
    if (!r?.voice || cosine(r.voice.v, body.v) < r.voice.thr) return FAIL("Ovoz mos kelmadi.");
    await clearStage();
    if (!(await startSession(st.a))) return FAIL("Kirib bo‘lmadi.");
    await recordDevice();
    return J({ ok: true, to: "/admin" });
  }
  return new NextResponse(null, { status: 404 });
}

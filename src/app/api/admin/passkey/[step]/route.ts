import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse, type AuthenticationResponseJSON, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { NextResponse } from "next/server";
import { allow, clientIp, getAdmin } from "@/lib/auth";
import { bioRows, clearStage, getStage, setStage } from "@/lib/bio";
import { describe, recordDevice } from "@/lib/devices";
import { rp, saveChallenge, startSession, takeChallenge } from "@/lib/passkey";
import { sb } from "@/lib/supabase";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
const FAIL = () => NextResponse.json({ ok: false, message: "Face ID / Touch ID orqali kirib bo‘lmadi." }, { status: 400 });
type Cred = { id: string; admin_id: string; public_key: string; counter: number; transports: string[] };

export async function POST(req: Request, { params }: { params: Promise<{ step: string }> }) {
  const { step } = await params; const { rpID, origin, rpName } = rp();
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* bo'sh */ }

  // --- Ro'yxatdan o'tkazish (faqat kirgan admin) ---
  if (step === "register-options" || step === "register-verify") {
    const admin = await getAdmin();
    if (!admin) return NextResponse.json({ ok: false, message: "Avval parol bilan kiring." }, { status: 401 });
    if (step === "register-options") {
      const ex = await sb(`/rest/v1/admin_passkeys?select=id&admin_id=eq.${admin.id}`, { service: true });
      const have = ex.ok ? ((await ex.json()) as { id: string }[]) : [];
      const options = await generateRegistrationOptions({
        rpName, rpID, userName: admin.email, userID: new TextEncoder().encode(admin.id), attestationType: "none",
        excludeCredentials: have.map((c) => ({ id: c.id })),
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
      });
      if (!(await saveChallenge("register", options.challenge, admin.id))) return FAIL();
      return NextResponse.json({ ok: true, options });
    }
    const ch = await takeChallenge("register");
    if (!ch || ch.admin_id !== admin.id) return FAIL();
    try {
      const v = await verifyRegistrationResponse({ response: body.response as RegistrationResponseJSON, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
      if (!v.verified) return FAIL();
      const c = v.registrationInfo.credential;
      const ua = (await headers()).get("user-agent") ?? "";
      const ins = await sb("/rest/v1/admin_passkeys", { service: true, method: "POST", body: JSON.stringify({ id: c.id, admin_id: admin.id, public_key: Buffer.from(c.publicKey).toString("base64url"), counter: c.counter, transports: c.transports ?? [], label: describe(ua) }) });
      return ins.ok ? NextResponse.json({ ok: true }) : FAIL();
    } catch { return FAIL(); }
  }

  // --- Kirish (parolsiz, biometrik tasdiq majburiy) ---
  if (step === "login-options") {
    if (!(await allow(`pk:${await clientIp()}`, 12, 900))) return NextResponse.json({ ok: false, message: "Urinishlar ko‘p. Keyinroq urinib ko‘ring." }, { status: 429 });
    const st = await getStage(); let allow1: { id: string }[] | undefined;
    if (st?.s === 1) { const k = await sb(`/rest/v1/admin_passkeys?select=id&admin_id=eq.${st.a}`, { service: true }); allow1 = k.ok ? ((await k.json()) as { id: string }[]) : undefined; }
    const options = await generateAuthenticationOptions({ rpID, userVerification: "required", allowCredentials: allow1?.length ? allow1 : undefined });
    if (!(await saveChallenge("login", options.challenge))) return FAIL();
    return NextResponse.json({ ok: true, options });
  }
  if (step === "login-verify") {
    if (!(await allow(`pkv:${await clientIp()}`, 12, 900))) return NextResponse.json({ ok: false, message: "Urinishlar ko‘p. Keyinroq urinib ko‘ring." }, { status: 429 });
    const ch = await takeChallenge("login"); const resp = body.response as AuthenticationResponseJSON | undefined;
    if (!ch || !resp?.id) return FAIL();
    const r = await sb(`/rest/v1/admin_passkeys?select=id,admin_id,public_key,counter,transports&id=eq.${encodeURIComponent(resp.id)}`, { service: true });
    const [cred] = r.ok ? ((await r.json()) as Cred[]) : [];
    if (!cred) return FAIL();
    try {
      const v = await verifyAuthenticationResponse({
        response: resp, expectedChallenge: ch.challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
        credential: { id: cred.id, publicKey: Buffer.from(cred.public_key, "base64url"), counter: Number(cred.counter), transports: cred.transports as never },
      });
      if (!v.verified) return FAIL();
      await sb(`/rest/v1/admin_passkeys?id=eq.${encodeURIComponent(cred.id)}`, { service: true, method: "PATCH", body: JSON.stringify({ counter: v.authenticationInfo.newCounter, last_used: new Date().toISOString() }) });
      // Ko'p bosqichli himoya: yuz (1) → passkey (2) → ovoz (3). Yoqilmagan bosqich o'tkazib yuboriladi.
      const [bio] = await bioRows(cred.admin_id); const st = await getStage();
      if (st && st.a !== cred.admin_id) return FAIL();
      if (bio?.face && !(st && st.a === cred.admin_id)) return NextResponse.json({ ok: false, message: "Avval yuz tekshiruvidan o‘ting." }, { status: 400 });
      if (bio?.voice) { await setStage(cred.admin_id, 2); return NextResponse.json({ ok: true, next: "voice" }); }
      await clearStage();
      if (!(await startSession(cred.admin_id))) return FAIL();
      await recordDevice();
      return NextResponse.json({ ok: true, to: "/admin" });
    } catch { return FAIL(); }
  }
  return new NextResponse(null, { status: 404 });
}

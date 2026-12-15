"use client";
import { startAuthentication, startRegistration, browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { useEffect, useState } from "react";

async function post(step: string, body?: unknown) {
  const r = await fetch(`/api/admin/passkey/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}), credentials: "same-origin" });
  return (await r.json().catch(() => ({ ok: false, message: "Server javob bermadi." }))) as { ok: boolean; message?: string; options?: never; to?: string };
}
const msg = (e: unknown) => (e instanceof Error && e.name === "NotAllowedError" ? "Bekor qilindi yoki vaqt tugadi." : "Qurilma Face ID / Touch ID ni qo‘llamadi.");

export function PasskeyLogin() {
  const [ok, setOk] = useState(false), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setOk(browserSupportsWebAuthn()); }, []);
  if (!ok) return null;
  return (
    <div className="stack" style={{ width: "100%", gap: 6 }}>
      <button type="button" className="btn" style={{ width: "100%" }} disabled={busy} onClick={async () => {
        setErr(""); setBusy(true);
        try {
          const o = await post("login-options"); if (!o.ok || !o.options) throw new Error(o.message);
          const resp = await startAuthentication({ optionsJSON: o.options });
          const v = await post("login-verify", { response: resp });
          if (!v.ok) { setErr(v.message ?? "Kirib bo‘lmadi."); return; }
          window.location.href = v.to ?? "/admin";
        } catch (e) { setErr(e instanceof Error && e.message && e.name === "Error" ? e.message : msg(e)); } finally { setBusy(false); }
      }}>🔐 Face ID / Touch ID bilan kirish</button>
      {err && <p className="error small" role="alert">{err}</p>}
    </div>
  );
}

export function PasskeyAdd() {
  const [ok, setOk] = useState(false), [m, setM] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { setOk(browserSupportsWebAuthn()); }, []);
  if (!ok) return <p className="small muted">Bu brauzer Face ID / Touch ID (passkey) ni qo‘llamaydi.</p>;
  return (
    <div className="stack" style={{ gap: 6 }}>
      <button type="button" className="btn primary" style={{ alignSelf: "start" }} disabled={busy} onClick={async () => {
        setM(""); setBusy(true);
        try {
          const o = await post("register-options"); if (!o.ok || !o.options) throw new Error(o.message);
          const resp = await startRegistration({ optionsJSON: o.options });
          const v = await post("register-verify", { response: resp });
          if (!v.ok) { setM(v.message ?? "Saqlanmadi."); return; }
          window.location.reload();
        } catch (e) { setM(e instanceof Error && e.name === "Error" && e.message ? e.message : msg(e)); } finally { setBusy(false); }
      }}>➕ Shu qurilmaga Face ID / Touch ID qo‘shish</button>
      {m && <p className="error small" role="alert">{m}</p>}
    </div>
  );
}

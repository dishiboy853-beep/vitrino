"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { PasskeyLogin } from "@/components/admin/passkey";
import { login, requestReset } from "@/features/auth/actions";

export default function LoginPage() {
  const [reset, setReset] = useState(false);
  const [error, action, pending] = useActionState(login, "");
  const [info, resetAction, sending] = useActionState(requestReset, "");
  return (
    <main className="auth">
      <form action={reset ? resetAction : action} className="auth-card page">
        <span className="auth-logo"><Logo /></span>
        <h1 className="h3">{reset ? "Parolni tiklash" : "Hisobingizga kirish"}</h1>
        <p className="muted small">{reset ? "Emailingizga havola yuboramiz" : "Davom etish uchun tizimga kiring"}</p>
        <label className="pill"><Icon name="mail" size={18} /><input name="email" type="email" required autoComplete="username" placeholder="Email manzil" aria-label="Email" /></label>
        {!reset && <label className="pill"><Icon name="lock" size={18} /><input name="password" type="password" required autoComplete="current-password" placeholder="Parol" aria-label="Parol" /></label>}
        <div className="row between small" style={{ width: "100%" }}>
          {reset ? <span /> : <label className="check"><input type="checkbox" name="remember" defaultChecked />Meni eslab qolish</label>}
          <button type="button" className="text-btn" onClick={() => setReset(!reset)}>{reset ? "← Kirishga qaytish" : "Parolni unutdingiz?"}</button>
        </div>
        {!reset && error && <p className="error" role="alert">{error}</p>}
        {reset && info && <p className="small" role="status">{info}</p>}
        <button className="btn primary" style={{ width: "100%" }} disabled={pending || sending}>{reset ? "Havola yuborish" : "Kirish"} <Icon name="arrow" size={16} /></button>
        {!reset && <PasskeyLogin />}
        <Link href="/" className="small muted">Saytga qaytish</Link>
      </form>
    </main>
  );
}

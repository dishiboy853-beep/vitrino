"use client";
import { useActionState, useEffect, useState } from "react";
import { changePassword } from "@/features/auth/actions";

export function PasswordForm({ fromLink = false }: { fromLink?: boolean }) {
  const [message, action, pending] = useActionState(changePassword, "");
  const [token, setToken] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (fromLink) setToken(new URLSearchParams(location.hash.slice(1)).get("access_token") ?? "");
  }, [fromLink]);
  return (
    <form action={action} className="card stack" style={{ maxWidth: 440, width: "100%" }}>
      <h2 className="h3">Yangi parol</h2>
      <input type="hidden" name="token" value={token} />
      <label className="field">Kamida 12 belgi<input name="password" type="password" required minLength={12} autoComplete="new-password" /></label>
      {message && <p className="small" role="status">{message}</p>}
      <button className="btn primary" disabled={pending}>Saqlash</button>
    </form>
  );
}

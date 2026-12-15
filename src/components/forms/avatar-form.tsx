"use client";
import { useActionState, useRef } from "react";
import { removeAvatar, uploadAvatar, type AvatarState } from "@/features/customer/actions";

export function AvatarForm() {
  const [st, act, pending] = useActionState<AvatarState, FormData>(uploadAvatar, {});
  const form = useRef<HTMLFormElement>(null);
  return (
    <div className="stack" style={{ gap: 6 }}>
      <form ref={form} action={act} className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <label className="btn sm" style={{ cursor: "pointer" }}>
          {pending ? "Yuklanmoqda…" : "📷 Rasm qo‘yish"}
          <input type="file" name="file" accept="image/jpeg,image/png,image/webp" hidden onChange={() => form.current?.requestSubmit()} />
        </label>
        <button type="submit" formAction={removeAvatar} className="btn sm" formNoValidate>Google rasmi</button>
      </form>
      {st.message && <small className={st.ok ? "ok" : "err"} role="status">{st.message}</small>}
    </div>
  );
}

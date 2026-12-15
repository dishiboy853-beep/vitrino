"use client";
import { Fragment, useActionState } from "react";
import { submitReview, type ReviewState } from "@/features/customer/actions";

export function ReviewForm({ initial, status }: { initial?: { rating: number; body: string; role: string | null }; status?: "pending" | "published" }) {
  const [st, act, pending] = useActionState<ReviewState, FormData>(submitReview, {});
  return (
    <form action={act} className="card stack review-form">
      <div className="row between"><h3 className="h3">{initial ? "Sharhingiz" : "Fikringizni qoldiring"}</h3>
        {status && <span className="badge">{status === "published" ? "✅ Saytda ko‘rinadi" : "⏳ Tasdiq kutilmoqda"}</span>}</div>
      <fieldset className="stars-input" aria-label="Baho">
        {[5, 4, 3, 2, 1].map((n) => (<Fragment key={n}><input type="radio" id={`st${n}`} name="rating" value={n} defaultChecked={initial?.rating === n} required /><label htmlFor={`st${n}`} title={`${n} yulduz`}>★</label></Fragment>))}
      </fieldset>
      <input name="role" className="input" maxLength={60} placeholder="Lavozim yoki loyiha (ixtiyoriy), masalan: GoldFit mijozi" defaultValue={initial?.role ?? ""} />
      <textarea name="body" className="input" rows={4} minLength={10} maxLength={600} required placeholder="VITRINO bilan ishlash tajribangiz qanday bo‘ldi?" defaultValue={initial?.body ?? ""} />
      {st.error && <p className="error" role="alert">{st.error}</p>}
      {st.ok && <p className="ok" role="status">Rahmat! Sharhingiz administrator tasdiqlagach saytda chiqadi.</p>}
      <button className="btn primary" disabled={pending} style={{ alignSelf: "start" }}>{pending ? "Yuborilmoqda…" : initial ? "Yangilash" : "Yuborish"}</button>
    </form>
  );
}

"use client";
import Link from "next/link";
import { startTransition, useActionState } from "react";
import { submitOrder, trackOrder, type OrderState, type TrackState } from "@/features/orders/actions";

export function OrderForm({ services, selected, name = "", email = "" }: { services: { id: string; title: string }[]; selected?: string; name?: string; email?: string }) {
  const [state, action, pending] = useActionState(submitOrder, {} as OrderState);
  if (state.number) {
    return (
      <div className="card stack" role="status">
        <h2 className="h2">Buyurtmangiz qabul qilindi ✅</h2>
        <p>Buyurtma raqami: <b>{state.number}</b></p>
        <p>Maxfiy tekshiruv kodi: <b>{state.code}</b></p>
        <p className="muted small">Kod faqat hozir ko‘rsatiladi. Uni saqlab qo‘ying.</p>
        {state.warning && <p className="error">{state.warning}</p>}
        <Link href="/order/track" className="btn primary">Holatni tekshirish</Link>
      </div>
    );
  }
  const err = (k: string) => state.errors?.[k] && <span className="error">{state.errors[k]}</span>;
  // React 19 formani amaldan keyin tozalaydi; onSubmit orqali yuborib, kiritilgan matnni saqlaymiz.
  return (
    <form className="card stack" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
      <label className="field">Ismingiz *<input name="name" defaultValue={name} required minLength={2} maxLength={120} autoComplete="name" />{err("name")}</label>
      <label className="field">Telefon *<input name="phone" type="tel" required placeholder="+998 90 123 45 67" autoComplete="tel" />{err("phone")}</label>
      <label className="field">Telegram username<input name="telegram" placeholder="@username" />{err("telegram")}</label>
      <label className="field">Email (ixtiyoriy)<input name="email" type="email" defaultValue={email} autoComplete="email" />{err("email")}</label>
      <label className="field">Xizmat turi
        <select name="service" defaultValue={selected ?? ""}>
          <option value="">Tanlang</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
      </label>
      <label className="field">Loyiha tavsifi *<textarea name="description" required minLength={10} maxLength={5000} />{err("description")}</label>
      <label className="field">Budjet<input name="budget" maxLength={100} />{err("budget")}</label>
      <label className="field">Muddat<input name="deadline" maxLength={100} />{err("deadline")}</label>
      <label className="field">Fayl (PDF yoki rasm, 5 MB gacha)<input name="file" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" />{err("file")}</label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: -9999 }} />
      <label className="check"><input type="checkbox" name="consent" required /><span><Link href="/privacy" className="link">Maxfiylik siyosati</Link>ga roziman.</span></label>
      {err("consent")}
      {state.message && <p className="toast error" role="alert">{state.message}</p>}
      <button className="btn primary" disabled={pending}>{pending ? "Yuborilmoqda..." : "Buyurtma yuborish"}</button>
    </form>
  );
}

const statusText: Record<string, string> = { NEW: "Yangi", REVIEWING: "Ko‘rib chiqilmoqda", CONTACTED: "Bog‘lanildi", NEGOTIATION: "Kelishilmoqda", IN_PROGRESS: "Jarayonda", COMPLETED: "Bajarildi", CANCELLED: "Bekor qilindi" };

export function TrackForm() {
  const [state, action, pending] = useActionState(trackOrder, {} as TrackState);
  return (
    <form className="card stack" action={action}>
      <label className="field">Buyurtma raqami<input name="number" required placeholder="VT-YYMMDD-XXXXXX" /></label>
      <label className="field">Maxfiy kod<input name="code" required autoComplete="off" /></label>
      <button className="btn primary" disabled={pending}>{pending ? "Tekshirilmoqda..." : "Tekshirish"}</button>
      {state.message && <p className="toast error" role="alert">{state.message}</p>}
      {state.status && <p className="toast" role="status"><b>{state.number}</b>: {statusText[state.status] ?? state.status}</p>}
    </form>
  );
}

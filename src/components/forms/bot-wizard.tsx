"use client";
import { useActionState, useState } from "react";
import { createBot, type BfState } from "@/features/botstudio/actions";

const KINDS: [string, string][] = [
  ["movie", "🎬 Kino bot (kod yuborilsa kino chiqadi)"], ["miniapp", "📱 Mini App bot (Telegram ichida ilova/katalog)"],
  ["sales", "Savdo boti"], ["shop", "Internet do‘kon boti"], ["orders", "Buyurtma qabul qilish boti"], ["payment", "To‘lov boti"], ["support", "Mijozlar bilan aloqa boti"],
  ["auto", "Avtomatlashtirilgan xizmat boti"], ["ai", "AI chatbot"], ["personal", "Shaxsiy bot"], ["other", "Boshqa turdagi bot"],
];
const TITLES = ["Nom", "Tur", "Tavsif", "Token", "Tasdiqlash"];

export function BotWizard() {
  const [st, act, pending] = useActionState<BfState, FormData>(createBot, {});
  const [step, setStep] = useState(0);
  const [v, setV] = useState({ name: "", kind: "", description: "", token: "" });
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((o) => ({ ...o, [k]: e.target.value }));
  const can = [v.name.trim().length >= 2, !!v.kind, true, /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/.test(v.token.trim()), true][step];
  return (
    <form action={act} className="card stack" style={{ gap: 18 }} autoComplete="off">
      <ol className="row" style={{ gap: 8, flexWrap: "wrap", listStyle: "none", padding: 0, margin: 0 }} aria-label="Bosqichlar">
        {TITLES.map((t, i) => <li key={t} className={i === step ? "badge" : "muted small"} style={{ opacity: i <= step ? 1 : .55 }}>{i + 1}. {t}</li>)}
      </ol>
      <div hidden={step !== 0}><label className="field">1-bosqich · Bot nomi<input className="input" name="name" value={v.name} onChange={set("name")} maxLength={60} placeholder="Masalan: Do‘konim boti" /></label></div>
      <div hidden={step !== 1}>
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}><legend className="small"><b>2-bosqich · Bot turi</b></legend>
          {KINDS.map(([k, l]) => <label key={k} className="row" style={{ gap: 8 }}><input type="radio" name="kind" value={k} checked={v.kind === k} onChange={set("kind")} />{l}</label>)}
        </fieldset></div>
      <div hidden={step !== 2}><label className="field">3-bosqich · Qisqa tavsif (ixtiyoriy)<textarea className="input" name="description" value={v.description} onChange={set("description")} maxLength={500} placeholder="Bot nima uchun kerak?" /></label></div>
      <div hidden={step !== 3} className="stack">
        <label className="field">4-bosqich · Telegram bot tokeni<input className="input" name="token" type="password" value={v.token} onChange={set("token")} maxLength={80} placeholder="123456789:AA…" autoComplete="off" spellCheck={false} /></label>
        <div className="card small stack" style={{ gap: 4 }}>
          <b>Tokenni qanday olaman?</b>
          <span>1) Telegram’da <b>@BotFather</b> ni oching → <b>/newbot</b> yozing.</span>
          <span>2) Bot nomi va <b>_bot</b> bilan tugaydigan username bering.</span>
          <span>3) BotFather bergan uzun tokenni shu yerga qo‘ying. Token serverda shifrlangan holda saqlanadi, hech kimga ko‘rsatilmaydi.</span>
        </div>
      </div>
      <div hidden={step !== 4} className="stack small">
        <p><b>Tekshiring:</b> «{v.name}» · {KINDS.find(([k]) => k === v.kind)?.[1]}</p>
        <p className="muted">Bot yaratilgach admin tasdiqlaydi, shundan keyin 24 soatlik bepul sinov boshlanadi. Sinov tugagach bot to‘xtaydi va davom ettirish uchun to‘lov kerak bo‘ladi.</p>
      </div>
      {st.message && <p className="toast error" role="alert">{st.message}</p>}
      <div className="row between">
        <button type="button" className="btn" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Orqaga</button>
        {step < 4
          ? <button type="button" className="btn primary" disabled={!can} onClick={() => setStep((s) => s + 1)}>Keyingi →</button>
          : <button type="submit" className="btn primary" disabled={pending}>{pending ? "Tekshirilmoqda…" : "Botni yaratish"}</button>}
      </div>
    </form>
  );
}

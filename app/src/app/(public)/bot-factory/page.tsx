import type { Metadata } from "next";
import { CustomerLogin } from "@/components/forms/customer-login";
import { getCustomer } from "@/lib/customer";
import { sb } from "@/lib/supabase";
import { createFactoryBot, requestFactoryPayment } from "@/features/factory/actions";
import Link from "next/link";

export const metadata: Metadata = { title: "BOT FACTORY — AI Telegram bot yaratish", robots: { index: false } };
type FactoryBot = { id: string; name: string; username: string; status: string; trial_started_at: string; trial_ends_at: string; payment_note: string | null; created_at: string };
const statusLabel: Record<string, string> = { trial: "Bepul sinov", payment_pending: "To‘lov tekshirilmoqda", active: "Faol", paused: "To‘xtatilgan" };
const date = (value: string) => new Date(value).toLocaleString("uz-UZ", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Tashkent" });

export default async function BotFactoryPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const customer = await getCustomer();
  if (!customer) return <section className="section two"><div className="stack"><span className="eyebrow">VITRINO LABS / AUTOMATION</span><h1 className="h1">BOT <span className="grad">FACTORY</span></h1><p className="muted">O‘z Telegram botingizni yarating. Har bir yangi bot uchun 1 kunlik bepul sinov muddati beriladi.</p><ul className="muted"><li>AI orqali mijozlar bilan suhbat</li><li>O‘zingizning Telegram bot tokeningiz</li><li>Sinov va xizmat holatini shaxsiy kabinetdan boshqarish</li></ul></div><CustomerLogin next="/bot-factory" title="BOT FACTORY uchun hisobingizga kiring" /></section>;
  if (customer.blocked || customer.unavailable) return <section className="section"><div className="card stack"><h1 className="h2">BOT FACTORY</h1><p className="muted">Hisobingiz hozir xizmatdan foydalanishga ruxsat bermayapti. {customer.unavailable ? "Baza sozlamalarini admin tekshirishi kerak." : "Admin bilan bog‘laning."}</p><Link href="/account" className="btn">Shaxsiy kabinet</Link></div></section>;
  const res = await sb(`/rest/v1/factory_bots?select=id,name,username,status,trial_started_at,trial_ends_at,payment_note,created_at&user_id=eq.${customer.id}&order=created_at.desc`, { service: true });
  const bots = res.ok ? await res.json() as FactoryBot[] : [];
  const dbMissing = !res.ok && [404, 400].includes(res.status);
  return <section className="section stack">
    <div className="stack" style={{ maxWidth: 760 }}><span className="eyebrow">VITRINO LABS / AUTOMATION</span><h1 className="h1">BOT <span className="grad">FACTORY</span></h1><p className="muted">G‘oyangizni yozing, Telegram bot tokenini ulang va AI yordamchingizni ishga tushiring.</p><div className="grid four"><div className="card"><b>01 · Yaratish</b><p className="small muted">BotFather tokenini ulang va vazifasini tushuntiring.</p></div><div className="card"><b>02 · Sinash</b><p className="small muted">1 kun bepul sinov muddati.</p></div><div className="card"><b>03 · To‘lov</b><p className="small muted">Sinovdan keyin to‘lov so‘rovi yuboring.</p></div><div className="card"><b>04 · Faollashish</b><p className="small muted">Admin tekshiradi va qo‘lda yoqadi.</p></div></div></div>
    {sp.ok && <p className="toast" role="status">{sp.ok}</p>}{sp.err && <p className="toast error" role="alert">{sp.err}</p>}
    {dbMissing && <p className="toast error">BOT FACTORY bazasi tayyor emas. Admin Supabase SQL Editor’da `0008_bot_factory.sql` faylini ishga tushirishi kerak.</p>}
    <div className="card stack" style={{ maxWidth: 820 }}><h2 className="h2">+ Yangi AI bot yaratish</h2><p className="small muted">Avval Telegram’da @BotFather orqali bot yarating va token oling. Token maxfiy saqlanadi, boshqa mijozlarga ko‘rsatilmaydi.</p>
      <form action={createFactoryBot} className="stack"><label className="field">Bot nomi<input name="name" required minLength={2} maxLength={80} placeholder="Masalan: Vitrino Shop Assistant" /></label><label className="field">Telegram bot tokeni<input name="token" required type="password" autoComplete="new-password" placeholder="@BotFather bergan token" /></label><label className="field">Bot nima ish qilishi kerak?<textarea name="instructions" required minLength={20} maxLength={5000} placeholder="Masalan: Siz onlayn do‘kon yordamchisisiz. Mahsulotlar haqida ma’lumot bering, buyurtma olish uchun ism, telefon va mahsulot nomini so‘rang. Har doim o‘zbek tilida, muloyim javob bering..." /></label><p className="small muted">Har bir botga alohida 24 soatlik sinov beriladi. Bot suhbatlari AI javobini tayyorlash uchun OpenAI API orqali qayta ishlanadi.</p><button className="btn primary" type="submit">Botni yaratish va ulash ↗</button></form>
    </div>
    <div className="stack"><h2 className="h2">Mening botlarim <span className="badge">{bots.length}</span></h2>{bots.length === 0 ? <p className="empty">Hali bot yaratmagansiz.</p> : <div className="grid">{bots.map((bot) => { const expired = bot.status === "trial" && new Date(bot.trial_ends_at).getTime() <= Date.now(); const current = expired ? "Sinov tugagan" : statusLabel[bot.status] ?? bot.status; return <article key={bot.id} className="card stack"><div className="row between"><b>{bot.name}</b><span className="badge">{current}</span></div><p className="muted small">@{bot.username}</p><div className="small muted">Sinov tugashi: {date(bot.trial_ends_at)}</div>{bot.status !== "active" && bot.status !== "paused" && <form action={requestFactoryPayment.bind(null, bot.id)} className="stack"><label className="field">To‘lov haqida izoh (ixtiyoriy)<input name="payment_note" maxLength={300} placeholder="To‘lov vaqti yoki chek raqami" /></label><button className="btn primary" type="submit">To‘lovni tekshirishga yuborish</button></form>}{bot.status === "paused" && <p className="small muted">Bot admin tomonidan vaqtincha to‘xtatilgan.</p>}</article>; })}</div>}</div>
  </section>;
}

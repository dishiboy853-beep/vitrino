import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { SubmitButton } from "@/components/ui/submit-button";
import { cancelPayment, deleteMyBot, replaceToken, submitPayment, toggleRun, updateBot } from "@/features/botstudio/actions";
import { BOT_COLS, KINDS, STATUS_TEXT, UUID, enforceExpiry, fmtDate, getSettings, isLive, leftText, money, type BfBot, type BfPlan } from "@/lib/bf";
import { getCustomer } from "@/lib/customer";
import { count, list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Bot boshqaruvi", robots: { index: false } };
export const dynamic = "force-dynamic";
type Pay = { id: string; plan_name: string; amount: number; status: string; reject_reason: string | null; created_at: string };
const PAY: Record<string, string> = { pending: "⏳ Kutilmoqda", reviewing: "🔎 Tekshirilmoqda", approved: "✅ Tasdiqlandi", rejected: "❌ Rad etildi", cancelled: "Bekor qilindi" };

export default async function BotPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const c = await getCustomer();
  if (!c || c.blocked || !UUID.test(id)) return notFound();
  await enforceExpiry(c.id);
  const [bot] = await list<BfBot>(`bf_bots?select=${BOT_COLS}&id=eq.${id}&user_id=eq.${c.id}&deleted_at=is.null`, { service: true });
  if (!bot) return notFound();
  const [logs, pays, plans, s, msgs] = await Promise.all([
    list<{ id: number; level: string; message: string; created_at: string }>(`bf_logs?select=id,level,message,created_at&bot_id=eq.${id}&level=neq.msg&order=created_at.desc&limit=15`, { service: true }),
    list<Pay>(`bf_payments?select=id,plan_name,amount,status,reject_reason,created_at&bot_id=eq.${id}&order=created_at.desc&limit=8`, { service: true }),
    list<BfPlan>("bf_plans?select=*&active=eq.true&order=sort.asc,price.asc", { service: true }),
    getSettings(), count(`bf_logs?select=id&bot_id=eq.${id}&level=eq.msg`, { service: true }),
  ]);
  const live = isLive(bot), openPay = pays.some((p) => p.status === "pending" || p.status === "reviewing");
  const end = bot.status === "trial" ? bot.trial_ends_at : bot.paid_until;
  return (
    <section className="section stack">
      <LiveRefresh seconds={30} />
      <Link href="/my-bots" className="link small">← Mening botlarim</Link>
      {sp.ok && <p className="toast" role="status">{sp.ok}</p>}{sp.err && <p className="toast error" role="alert">{sp.err}</p>}
      <div className="card stack">
        <div className="row between"><h1 className="h2">{bot.name}</h1><span className="badge">{bot.running ? "🟢 Ishlayapti" : "⏸ To‘xtagan"}</span></div>
        <p className="muted small">{KINDS[bot.kind] ?? bot.kind}{bot.username ? <> · <a className="link" href={`https://t.me/${bot.username}`} target="_blank" rel="noreferrer">@{bot.username}</a></> : null} · {STATUS_TEXT[bot.status]}</p>
        {bot.status === "pending" && <p>⏳ Admin botingizni tekshirmoqda. Tasdiqlangach 24 soatlik bepul sinov avtomatik boshlanadi.</p>}
        {bot.status === "rejected" && <p role="alert">❌ Bot rad etildi{bot.reject_reason ? `: ${bot.reject_reason}` : ""}.</p>}
        {(bot.status === "trial" || bot.status === "active") && <p><b>{bot.status === "trial" ? "Sinov" : "Obuna"}:</b> {leftText(end)} <span className="muted small">(tugash: {fmtDate(end)})</span></p>}
        {bot.status === "expired" && <p role="alert">⏰ Muddat tugadi, bot to‘xtatilgan. Davom ettirish uchun quyida tarif tanlab to‘lov qiling.</p>}
        <p className="small muted">Qabul qilingan xabarlar: {msgs}</p>
        {live && <form action={toggleRun.bind(null, id)}><SubmitButton className="btn primary">{bot.running ? "⏸ To‘xtatish" : "▶ Ishga tushirish"}</SubmitButton></form>}
      </div>

      {(bot.status === "trial" || bot.status === "active" || bot.status === "expired") && (
        <div className="card stack">
          <h2 className="h3">To‘lov va tariflar</h2>
          {s.pay_info ? <p className="small" style={{ whiteSpace: "pre-wrap" }}><b>To‘lov rekvizitlari:</b>{"\n"}{s.pay_info}</p> : <p className="small muted">To‘lov rekvizitlari hali kiritilmagan — admin bilan bog‘laning.</p>}
          {plans.length === 0 ? <p className="muted small">Hozircha tariflar yo‘q.</p> : openPay ? <p className="small">Oldingi to‘lovingiz tekshirilmoqda.</p> : (
            <form action={submitPayment.bind(null, id)} className="stack">
              {plans.map((p) => <label key={p.id} className="card row" style={{ gap: 10, alignItems: "start" }}><input type="radio" name="plan" value={p.id} required /><span><b>{p.name}</b> — {money(p.price)} / {p.days} kun{p.features.length > 0 && <small className="muted" style={{ display: "block" }}>{p.features.join(" · ")}</small>}</span></label>)}
              <label className="field">To‘lov cheki (JPG/PNG/WebP, 3 MB gacha)<input type="file" name="proof" accept="image/jpeg,image/png,image/webp" required /></label>
              <label className="field">Izoh (ixtiyoriy)<input className="input" name="note" maxLength={300} /></label>
              <SubmitButton className="btn primary">To‘lovni yuborish</SubmitButton>
            </form>)}
          {pays.map((p) => (
            <div key={p.id} className="row between small"><span>{p.plan_name} · {money(p.amount)} · {new Date(p.created_at).toLocaleDateString("uz-UZ")}</span>
              <span>{PAY[p.status]}{p.reject_reason ? ` — ${p.reject_reason}` : ""} {(p.status === "pending" || p.status === "reviewing") && <form action={cancelPayment.bind(null, id, p.id)} style={{ display: "inline" }}><button className="link">bekor qilish</button></form>}</span></div>))}
        </div>)}

      <form action={updateBot.bind(null, id)} className="card stack">
        <h2 className="h3">Sozlamalar</h2>
        <label className="field">Nomi<input className="input" name="name" defaultValue={bot.name} maxLength={60} required /></label>
        <label className="field">Tavsif<textarea className="input" name="description" defaultValue={bot.description} maxLength={500} /></label>
        <label className="field">Salomlashuv xabari (/start)<textarea className="input" name="welcome" defaultValue={bot.welcome} maxLength={1000} /></label>
        <label className="field">Avtomatik javob (boshqa xabarlarga)<textarea className="input" name="auto_reply" defaultValue={bot.auto_reply} maxLength={1000} placeholder="Bo‘sh qolsa salomlashuv xabari yuboriladi" /></label>
        <SubmitButton className="btn primary" >Saqlash</SubmitButton>
      </form>

      <form action={replaceToken.bind(null, id)} className="card stack">
        <h2 className="h3">Tokenni yangilash</h2>
        <p className="small muted">BotFather’da token yangilangan bo‘lsa, yangisini kiriting (faqat shu botniki). Joriy token hech qachon ko‘rsatilmaydi.</p>
        <input className="input" type="password" name="token" placeholder="Yangi token" autoComplete="off" required />
        <SubmitButton className="btn">Yangilash</SubmitButton>
      </form>

      <div className="card stack"><h2 className="h3">Oxirgi hodisalar</h2>
        {logs.length === 0 ? <p className="muted small">Hali hodisa yo‘q.</p> : logs.map((l) => <div key={l.id} className="small row between"><span>{l.level === "error" ? "🔴" : l.level === "warn" ? "🟠" : "⚪"} {l.message}</span><span className="muted">{fmtDate(l.created_at)}</span></div>)}
      </div>

      <form action={deleteMyBot.bind(null, id)} className="card stack">
        <h2 className="h3">Botni o‘chirish</h2>
        <p className="small muted">Webhook o‘chiriladi, bot to‘xtaydi. Tasdiqlash uchun bot nomini yozing: <b>{bot.name}</b></p>
        <input className="input" name="confirm" autoComplete="off" required />
        <SubmitButton className="btn danger">O‘chirish</SubmitButton>
      </form>
    </section>
  );
}

import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { adminDelete, adminToggle, approveBot, deletePlan, extendTrial, rejectBot, reviewPayment, savePlan, saveBfSettings } from "@/features/botstudio/admin-actions";
import { requireAdmin } from "@/lib/auth";
import { BOT_COLS, KINDS, STATUS_TEXT, enforceExpiry, fmtDate, getSettings, leftText, money, type BfBot, type BfPlan } from "@/lib/bf";
import { list, sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";
type Pay = { id: string; bot_id: string; user_id: string; plan_name: string; plan_days: number; amount: number; status: string; proof_path: string | null; note: string | null; reject_reason: string | null; created_at: string };

export default async function BotOrders({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const admin = await requireAdmin(); const sp = await searchParams;
  await enforceExpiry();
  const [bots, pays, plans, s, errs] = await Promise.all([
    list<BfBot>(`bf_bots?select=${BOT_COLS}&deleted_at=is.null&order=created_at.desc&limit=200`, { service: true }),
    list<Pay>("bf_payments?select=*&order=created_at.desc&limit=100", { service: true }),
    list<BfPlan>("bf_plans?select=*&order=sort.asc,price.asc", { service: true }),
    getSettings(),
    list<{ bot_id: string }>(`bf_logs?select=bot_id&level=eq.error&created_at=gte.${new Date(Date.now() - 7 * 86400_000).toISOString()}&limit=1000`, { service: true }),
  ]);
  const name = new Map(bots.map((b) => [b.id, b.name]));
  const links = new Map<string, string>();
  await Promise.all(pays.filter((p) => p.proof_path).map(async (p) => {
    const res = await sb(`/storage/v1/object/sign/order-files/${p.proof_path}`, { token: admin.token, method: "POST", body: JSON.stringify({ expiresIn: 600 }) });
    if (res.ok) links.set(p.id, `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1${(await res.json()).signedURL}`);
  }));
  const pending = bots.filter((b) => b.status === "pending");
  const openPays = pays.filter((p) => p.status === "pending" || p.status === "reviewing");
  const income = pays.filter((p) => p.status === "approved").reduce((a, p) => a + p.amount, 0);
  const started = bots.filter((b) => b.trial_started_at).length, paid = new Set(pays.filter((p) => p.status === "approved").map((p) => p.bot_id)).size;
  const conv = started ? Math.round((paid / started) * 100) : 0;
  const by = (st: string) => bots.filter((b) => b.status === st).length;
  return (
    <div className="stack page">
      <h1 className="h2">Bot Factory — mijoz botlari</h1>
      <p className="muted small">Mijozlar yaratgan botlar: tasdiqlash, sinov, to‘lovlar va tariflar. <Link className="link" href="/admin/bots">Telegram botlar (admin) →</Link></p>
      {sp.ok && <p className="toast" role="status">{sp.ok}</p>}{sp.err && <p className="toast error" role="alert">{sp.err}</p>}
      <div className="kpis">
        <div className="kpi"><b>{bots.length}</b><span>Jami botlar</span></div>
        <div className="kpi"><b>{bots.filter((b) => b.running).length}</b><span>Ishlayotgan</span></div>
        <div className="kpi"><b>{by("trial")}</b><span>Sinovda</span></div>
        <div className="kpi"><b>{by("active")}</b><span>To‘langan</span></div>
        <div className="kpi"><b>{errs.length}</b><span>Xatolar (7 kun)</span></div>
        <div className="kpi"><b>{money(income)}</b><span>Daromad</span></div>
        <div className="kpi"><b>{conv}%</b><span>Sinovdan to‘lovga ({paid}/{started})</span></div>
      </div>

      <h2 className="h3">Tasdiq kutayotgan botlar ({pending.length})</h2>
      {pending.length === 0 && <p className="muted small">Yo‘q.</p>}
      {pending.map((b) => (
        <article key={b.id} className="card stack"><b>{b.name} <span className="muted">{b.username && `@${b.username}`}</span></b>
          <small className="muted">{KINDS[b.kind]} · <Link className="link" href={`/admin/users/${b.user_id}`}>mijoz</Link> · {fmtDate(b.created_at)}</small>{b.description && <p className="small">{b.description}</p>}
          <div className="row"><form action={approveBot.bind(null, b.id)}><SubmitButton className="btn sm primary">✅ Tasdiqlash va sinovni boshlash</SubmitButton></form>
            <form action={rejectBot.bind(null, b.id)} className="row"><input className="input" name="reason" placeholder="Rad etish sababi" required minLength={3} style={{ maxWidth: 260 }} /><SubmitButton className="btn sm danger">Rad etish</SubmitButton></form></div>
        </article>))}

      <h2 className="h3">To‘lovlar ({openPays.length} ta kutilmoqda)</h2>
      <div className="table"><table><thead><tr><th>Sana</th><th>Bot</th><th>Tarif</th><th>Summa</th><th>Holat</th><th>Chek</th><th>Amal</th></tr></thead><tbody>
        {pays.length === 0 && <tr><td colSpan={7} className="muted">To‘lovlar yo‘q.</td></tr>}
        {pays.map((p) => (
          <tr key={p.id}><td>{fmtDate(p.created_at)}</td><td>{name.get(p.bot_id) ?? "—"}</td><td>{p.plan_name} ({p.plan_days} kun)</td><td>{money(p.amount)}</td>
            <td>{p.status}{p.reject_reason ? ` — ${p.reject_reason}` : ""}{p.note ? <small className="muted" style={{ display: "block" }}>{p.note}</small> : null}</td>
            <td>{links.get(p.id) ? <a className="link" href={links.get(p.id)} target="_blank" rel="noreferrer">Chekni ko‘rish</a> : "—"}</td>
            <td>{(p.status === "pending" || p.status === "reviewing") && <div className="stack" style={{ gap: 6 }}>
              <div className="row">{p.status === "pending" && <form action={reviewPayment.bind(null, p.id, "reviewing")}><SubmitButton className="btn sm">Tekshirilmoqda</SubmitButton></form>}
                <form action={reviewPayment.bind(null, p.id, "approve")}><SubmitButton className="btn sm primary">Tasdiqlash</SubmitButton></form></div>
              <form action={reviewPayment.bind(null, p.id, "reject")} className="row"><input className="input" name="reason" placeholder="Sabab" required minLength={3} style={{ maxWidth: 160 }} /><SubmitButton className="btn sm danger">Rad</SubmitButton></form></div>}</td></tr>))}
      </tbody></table></div>

      <h2 className="h3">Barcha botlar</h2>
      <div className="table"><table><thead><tr><th>Bot</th><th>Holat</th><th>Muddat</th><th>Amallar</th></tr></thead><tbody>
        {bots.length === 0 && <tr><td colSpan={4} className="muted">Botlar yo‘q.</td></tr>}
        {bots.map((b) => (
          <tr key={b.id}><td><b>{b.name}</b><small className="muted" style={{ display: "block" }}>{b.username ? `@${b.username} · ` : ""}<Link className="link" href={`/admin/users/${b.user_id}`}>mijoz</Link></small></td>
            <td>{STATUS_TEXT[b.status]} · {b.running ? "🟢 ishlayapti" : "⏸ to‘xtagan"}</td>
            <td>{b.status === "trial" ? leftText(b.trial_ends_at) : b.status === "active" ? leftText(b.paid_until) : "—"}</td>
            <td><div className="row">
              {b.status !== "pending" && b.status !== "rejected" && <form action={adminToggle.bind(null, b.id)}><SubmitButton className="btn sm">{b.running ? "To‘xtatish" : "Ishga tushirish"}</SubmitButton></form>}
              {["trial", "expired"].includes(b.status) && !b.paid_until && <form action={extendTrial.bind(null, b.id)} className="row"><input className="input" name="hours" type="number" min={1} max={168} defaultValue={24} style={{ width: 70 }} aria-label="Soat" /><SubmitButton className="btn sm">+ soat</SubmitButton></form>}
              <form action={adminDelete.bind(null, b.id)}><SubmitButton className="btn sm danger">O‘chirish</SubmitButton></form></div></td></tr>))}
      </tbody></table></div>

      <h2 className="h3">Tariflar</h2>
      {plans.map((p) => (
        <form key={p.id} action={savePlan} className="card row" style={{ flexWrap: "wrap", gap: 8 }}>
          <input type="hidden" name="id" value={p.id} />
          <input className="input" name="name" defaultValue={p.name} style={{ maxWidth: 160 }} aria-label="Nomi" required />
          <input className="input" name="price" type="number" min={0} defaultValue={p.price} style={{ maxWidth: 130 }} aria-label="Narx (so‘m)" required />
          <input className="input" name="days" type="number" min={1} defaultValue={p.days} style={{ maxWidth: 90 }} aria-label="Kun" required />
          <input className="input" name="sort" type="number" defaultValue={p.sort} style={{ maxWidth: 70 }} aria-label="Tartib" />
          <textarea className="input" name="features" defaultValue={p.features.join("\n")} placeholder="Xizmatlar (har biri yangi qatorda)" style={{ minHeight: 44, flex: 1, minWidth: 180 }} />
          <label className="row small"><input type="checkbox" name="active" defaultChecked={p.active} />Faol</label>
          <SubmitButton className="btn sm primary">Saqlash</SubmitButton>
          <button className="btn sm danger" formAction={deletePlan.bind(null, p.id)} formNoValidate>O‘chirish</button>
        </form>))}
      <form action={savePlan} className="card row" style={{ flexWrap: "wrap", gap: 8 }}>
        <b className="small">Yangi tarif:</b>
        <input className="input" name="name" placeholder="Nomi" style={{ maxWidth: 160 }} required />
        <input className="input" name="price" type="number" min={0} placeholder="Narx (so‘m)" style={{ maxWidth: 130 }} required />
        <input className="input" name="days" type="number" min={1} placeholder="Kun" style={{ maxWidth: 90 }} required />
        <textarea className="input" name="features" placeholder="Xizmatlar (har biri yangi qatorda)" style={{ minHeight: 44, flex: 1, minWidth: 180 }} />
        <label className="row small"><input type="checkbox" name="active" defaultChecked />Faol</label>
        <SubmitButton className="btn sm primary">Qo‘shish</SubmitButton>
      </form>

      <h2 className="h3">Sozlamalar</h2>
      <form action={saveBfSettings} className="card stack">
        <div className="row" style={{ flexWrap: "wrap" }}>
          <label className="field">Sinov muddati (soat)<input className="input" name="trial_hours" type="number" min={1} max={720} defaultValue={s.trial_hours} /></label>
          <label className="field">Bir mijozga maks. bot<input className="input" name="max_bots" type="number" min={1} max={50} defaultValue={s.max_bots} /></label>
        </div>
        <label className="field">To‘lov rekvizitlari (mijozga ko‘rsatiladi: karta raqami, Click/Payme va h.k.)<textarea className="input" name="pay_info" defaultValue={s.pay_info} maxLength={1000} /></label>
        <SubmitButton className="btn primary" >Saqlash</SubmitButton>
      </form>
    </div>
  );
}

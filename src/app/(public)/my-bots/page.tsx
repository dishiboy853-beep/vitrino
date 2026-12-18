import type { Metadata } from "next";
import Link from "next/link";
import { CustomerLogin } from "@/components/forms/customer-login";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { BOT_COLS, KINDS, STATUS_TEXT, enforceExpiry, getSettings, trialText, leftText, type BfBot } from "@/lib/bf";
import { getCustomer } from "@/lib/customer";
import { list } from "@/lib/supabase";
import { readNotices } from "@/features/botstudio/actions";

export const metadata: Metadata = { title: "Mening botlarim", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MyBots() {
  const c = await getCustomer();
  if (!c || c.blocked) return <section className="section"><CustomerLogin next="/my-bots" title="Botlaringizni ko‘rish uchun kiring" /></section>;
  await enforceExpiry(c.id);
  const [bots, notes, pays] = await Promise.all([
    list<BfBot>(`bf_bots?select=${BOT_COLS}&user_id=eq.${c.id}&deleted_at=is.null&order=created_at.desc`, { service: true }),
    list<{ id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string }>(`bf_notifications?select=*&user_id=eq.${c.id}&order=created_at.desc&limit=8`, { service: true }),
    list<{ id: string; status: string }>(`bf_payments?select=id,status&user_id=eq.${c.id}&status=in.(pending,reviewing)`, { service: true }),
  ]);
  const n = (f: (b: BfBot) => boolean) => bots.filter(f).length;
  const unread = notes.filter((x) => !x.read_at).length;
  return (
    <section className="section stack">
      <LiveRefresh seconds={30} />
      <div className="row between"><h1 className="h2">Mening botlarim</h1><Link href="/my-bots/new" className="btn primary">+ Yangi bot</Link></div>
      <div className="kpis">
        <div className="kpi"><b>{bots.length}</b><span>Jami botlar</span></div>
        <div className="kpi"><b>{n((b) => b.running)}</b><span>Ishlayotgan</span></div>
        <div className="kpi"><b>{n((b) => !b.running && b.status !== "pending")}</b><span>To‘xtatilgan</span></div>
        <div className="kpi"><b>{n((b) => b.status === "trial")}</b><span>Sinovda</span></div>
        <div className="kpi"><b>{pays.length}</b><span>To‘lov kutilmoqda</span></div>
      </div>
      {bots.length === 0 && <div className="card stack"><b>Hali botingiz yo‘q</b><p className="muted">Birinchi Telegram botingizni yarating: {trialText((await getSettings()).trial_hours).replace("lik", "")} bepul sinab ko‘ring.</p><Link href="/my-bots/new" className="btn primary" style={{ alignSelf: "start" }}>Bot yaratish</Link></div>}
      <div className="grid-2">
        {bots.map((b) => (
          <Link key={b.id} href={`/my-bots/${b.id}`} className="card stack" style={{ gap: 6 }}>
            <div className="row between"><b>{b.name}</b><span className="badge">{b.running ? "🟢 Ishlayapti" : b.status === "pending" ? "⏳ Tasdiq kutilmoqda" : "⏸ To‘xtagan"}</span></div>
            <small className="muted">{KINDS[b.kind] ?? b.kind}{b.username ? ` · @${b.username}` : ""}</small>
            <small>{STATUS_TEXT[b.status]}{b.status === "trial" ? ` · ${leftText(b.trial_ends_at)}` : b.status === "active" ? ` · ${leftText(b.paid_until)}` : ""}</small>
          </Link>))}
      </div>
      {notes.length > 0 && (
        <div className="card stack">
          <div className="row between"><b>Xabarnomalar {unread > 0 && <span className="badge">{unread} yangi</span>}</b>{unread > 0 && <form action={readNotices}><button className="btn sm">Hammasini o‘qilgan deb belgilash</button></form>}</div>
          {notes.map((x) => <div key={x.id} style={{ opacity: x.read_at ? .6 : 1 }}><b className="small">{x.title}</b>{x.body && <p className="small muted">{x.body}</p>}<small className="muted">{new Date(x.created_at).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent" })}</small></div>)}
        </div>)}
    </section>
  );
}

import type { Metadata } from "next";
import { AvatarForm } from "@/components/forms/avatar-form";
import Link from "next/link";
import { ReviewForm } from "@/components/forms/review-form";
import { CustomerLogin } from "@/components/forms/customer-login";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Stepper } from "@/components/ui/stepper";
import { statusText } from "@/config/status";
import { customerLogout, markNoticeRead } from "@/features/customer/actions";
import { getCustomer } from "@/lib/customer";
import { list } from "@/lib/supabase";
import { KINDS, STATUS_TEXT, getSettings, trialText, leftText, money, type BfBot } from "@/lib/bf";

export const metadata: Metadata = { title: "Hisobim", robots: { index: false } };

type Order = { id: string; order_number: string; status: string; created_at: string; services: { title: string } | null };
type Fav = { id: string; slug: string; title: string; cover: string | null };

const tier = (done: number) => (done >= 3 ? ["VIP hamkor", "💎"] : done >= 1 ? ["Doimiy mijoz", "⭐"] : ["Yangi mijoz", "✨"]);

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ auth?: string; why?: string }> }) {
  const sp = await searchParams;
  const c = await getCustomer();
  if (!c) return <section className="section two"><div className="stack"><h1 className="h1">Shaxsiy <span className="grad">kabinet</span></h1><p className="muted">Buyurtmalar, suhbat, saqlangan loyihalar va videolar — hammasi bir joyda.</p></div><CustomerLogin next="/account" error={sp.auth === "error"} why={sp.why} /></section>;
  if (c.unavailable) return <section className="section"><div className="card stack" role="alert"><h1 className="h2">Tizim hali sozlanmagan</h1><p className="muted">Hisobingiz tasdiqlandi, lekin baza jadvallari to‘liq emas (SQL ishga tushirilmagan). Sayt egasi: admin panel → Tizim tekshiruvi.</p><form action={customerLogout}><button className="btn">Chiqish</button></form></div></section>;
  if (c.blocked) return <section className="section"><div className="card stack" role="alert"><h1 className="h2">Hisobingiz bloklangan</h1><form action={customerLogout}><button className="btn">Chiqish</button></form></div></section>;

  const [orders, favs] = await Promise.all([
    list<Order>(`orders?select=id,order_number,status,created_at,services(title)&user_id=eq.${c.id}&order=created_at.desc`, { service: true }),
    list<{ kind: "project" | "media"; item_id: string }>(`favorites?select=kind,item_id&user_id=eq.${c.id}&order=created_at.desc`, { service: true }),
  ]);
  const ids = (k: string) => favs.filter((f) => f.kind === k).map((f) => f.item_id).join(",");
  const [myReview, notices] = await Promise.all([
    list<{ rating: number; body: string; author_role: string | null; is_published: boolean }>(`reviews?select=rating,body,author_role,is_published&user_id=eq.${c.id}`, { service: true }).catch(() => []),
    list<{ id: string; kind: string; body: string; created_at: string }>(`user_notices?select=id,kind,body,created_at&user_id=eq.${c.id}&read_at=is.null&order=created_at.desc`, { service: true }).catch(() => []),
  ]);
  const [myBots, myPays] = await Promise.all([
    list<Pick<BfBot, "id" | "name" | "kind" | "username" | "status" | "running" | "trial_ends_at" | "paid_until" | "created_at">>(`bf_bots?select=id,name,kind,username,status,running,trial_ends_at,paid_until,created_at&user_id=eq.${c.id}&deleted_at=is.null&order=created_at.desc`, { service: true }),
    list<{ id: string; plan_name: string; amount: number; status: string; created_at: string }>(`bf_payments?select=id,plan_name,amount,status,created_at&user_id=eq.${c.id}&order=created_at.desc&limit=6`, { service: true }),
  ]);
  const [projects, media, msgs] = await Promise.all([
    ids("project") ? list<{ id: string; slug: string; title: string; cover_url: string | null }>(`projects?select=id,slug,title,cover_url&id=in.(${ids("project")})`) : [],
    ids("media") ? list<{ id: string; slug: string; title: string; thumbnail_url: string | null; youtube_id: string | null }>(`media_items?select=id,slug,title,thumbnail_url,youtube_id&id=in.(${ids("media")})`) : [],
    orders.length ? list<{ order_id: string }>(`order_messages?select=order_id&sender=eq.admin&order_id=in.(${orders.map((o) => o.id).join(",")})`, { service: true }) : [],
  ]);
  const saved: (Fav & { kind: string })[] = [
    ...projects.map((p) => ({ id: p.id, slug: `/projects/${p.slug}`, title: p.title, cover: p.cover_url, kind: "Loyiha" })),
    ...media.map((m) => ({ id: m.id, slug: `/media?item=${m.slug}`, title: m.title, cover: m.thumbnail_url ?? (m.youtube_id ? `https://i.ytimg.com/vi/${m.youtube_id}/hqdefault.jpg` : null), kind: "Media" })),
  ];
  const done = orders.filter((o) => o.status === "COMPLETED").length;
  const active = orders.filter((o) => !["COMPLETED", "CANCELLED"].includes(o.status));
  const [tierName, tierIcon] = tier(done);
  const replies = (id: string) => msgs.filter((m) => m.order_id === id).length;
  const first = c.name.split(" ")[0] || "Mehmon";
  const payLabel: Record<string, string> = { pending: "⏳ Kutilmoqda", reviewing: "🔎 Tekshirilmoqda", approved: "✅ Tasdiqlandi", rejected: "❌ Rad etildi", cancelled: "Bekor qilindi" };
  const timeline = [
    ...orders.map((o) => ({ at: o.created_at, icon: "📦", text: `Buyurtma ${o.order_number}` })),
    ...myBots.map((b) => ({ at: b.created_at, icon: "🤖", text: `Bot yaratildi: ${b.name}` })),
    ...myPays.map((p) => ({ at: p.created_at, icon: "💳", text: `To‘lov: ${p.plan_name} — ${payLabel[p.status] ?? p.status}` })),
  ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, 8);
  const steps = [!!c.avatar, orders.length > 0, myBots.length > 0, myReview.length > 0, saved.length > 0];
  const pct = Math.round(((steps.filter(Boolean).length + 1) / (steps.length + 1)) * 100);
  const badges = [
    ["🚀", "Birinchi buyurtma", orders.length > 0], ["🤖", "Bot egasi", myBots.length > 0], ["⭐", "Sharh yozgan", myReview.length > 0],
    ["💎", "VIP hamkor", done >= 3], ["♥", "Saqlovchi", saved.length >= 3], ["💳", "Faol obunachi", myBots.some((b) => b.status === "active")],
  ] as const;
  const since = c.since ? new Date(c.since).toLocaleDateString("uz-UZ", { year: "numeric", month: "long" }) : null;

  return (
    <section className="section stack me">
      <LiveRefresh seconds={20} />
      {notices.map((n) => (
        <div key={n.id} className={n.kind === "warning" ? "card notice warn" : "card notice"} role="alert">
          <div><b>{n.kind === "warning" ? "⚠️ Ogohlantirish" : "ℹ️ Xabar"}</b><p>{n.body}</p><small className="muted">{n.created_at.slice(0, 10)} · VITRINO jamoasidan</small></div>
          <form action={markNoticeRead.bind(null, n.id)}><button className="btn sm">Tushundim</button></form>
        </div>))}
      <div className="hero-me">
        <div className="avatar-xl">{c.avatar ? <img src={c.avatar} alt="" referrerPolicy="no-referrer" /> : first[0].toUpperCase()}</div>
        <div className="stack" style={{ gap: 6 }}>
          <span className="tier">{tierIcon} {tierName}</span>
          <h1 className="h1">Salom, <span className="grad">{first}</span></h1>
          <p className="muted small">{c.email} · {c.provider === "apple" ? "Apple" : "Google"} orqali kirgan{since ? ` · ${since}dan a’zo` : ""}</p>
          <div className="pbar" title={`Profil to‘laligi ${pct}%`}><i style={{ width: `${pct}%` }} /></div><small className="muted">Profil to‘laligi: {pct}%</small>
          <AvatarForm />
        </div>
        <div className="row hero-actions">
          <Link href="/order" className="btn primary">+ Yangi buyurtma</Link>
          <Link href="/my-bots" className="btn">🤖 Mening botlarim</Link>
          <form action={customerLogout}><button className="btn">Chiqish</button></form>
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><b>{orders.length}</b><span>Buyurtmalar</span></div>
        <div className="kpi"><b>{active.length}</b><span>Jarayonda</span></div>
        <div className="kpi"><b>{done}</b><span>Bajarilgan</span></div>
        <div className="kpi"><b>{saved.length}</b><span>Saqlangan</span></div>
      </div>

      <nav className="pnav" aria-label="Bo‘limlar"><a href="#botlar">🤖 Botlarim</a><a href="#buyurtmalar">📦 Buyurtmalar</a><a href="#tolovlar">💳 To‘lovlar</a><a href="#faoliyat">🕘 Faoliyat</a><a href="#saqlangan">♥ Saqlangan</a><a href="#sharh">★ Sharh</a></nav>

      <div className="badges" aria-label="Yutuqlar">{badges.map(([i, t, on]) => <span key={t} className={on ? "bdg on" : "bdg"} title={on ? "Olingan" : "Hali olinmagan"}>{i} {t}</span>)}</div>

      <h2 className="h2" id="botlar">Mening botlarim</h2>
      {myBots.length === 0 ? <div className="card stack"><p className="empty">Telegram botingiz yo‘q. {trialText((await getSettings()).trial_hours).replace("lik", "")} bepul sinab ko‘ring.</p><Link href="/my-bots/new" className="btn primary" style={{ alignSelf: "start" }}>🤖 Bot yaratish</Link></div> : (
        <div className="grid-2">{myBots.slice(0, 4).map((b) => (
          <Link key={b.id} href={`/my-bots/${b.id}`} className="card hover stack" style={{ gap: 6 }}>
            <div className="row between"><b>{b.name}</b><span className="badge">{b.running ? "🟢 Ishlayapti" : "⏸ To‘xtagan"}</span></div>
            <small className="muted">{KINDS[b.kind] ?? b.kind}{b.username ? ` · @${b.username}` : ""}</small>
            <small>{STATUS_TEXT[b.status]}{b.status === "trial" ? ` · ${leftText(b.trial_ends_at)}` : b.status === "active" ? ` · ${leftText(b.paid_until)}` : ""}</small>
          </Link>))}
          <Link href="/my-bots" className="card hover row" style={{ justifyContent: "center" }}>Barcha botlar →</Link></div>)}

      <h2 className="h2" id="buyurtmalar">Faol loyihalaringiz</h2>
      {active.length === 0 ? <div className="card stack"><p className="empty">Hozir faol buyurtma yo‘q. Yangi g‘oyangizni boshlaymizmi?</p><Link href="/order" className="btn primary" style={{ alignSelf: "start" }}>Buyurtma berish</Link></div> : (
        <div className="stack">{active.map((o) => (
          <Link key={o.id} href={`/account/orders/${o.id}`} className="card hover stack ordercard">
            <div className="row between"><span><b>{o.order_number}</b> <small className="muted">· {o.services?.title ?? "Xizmat tanlanmagan"}</small></span>
              <span className="row" style={{ gap: 8 }}>{replies(o.id) > 0 && <span className="badge">💬 {replies(o.id)}</span>}<span className="badge">{statusText[o.status]}</span></span></div>
            <Stepper status={o.status} />
          </Link>))}</div>
      )}

      {orders.length > active.length && (
        <div className="card stack"><h3 className="h3">Tarix</h3>
          {orders.filter((o) => !active.includes(o)).map((o) => <Link key={o.id} href={`/account/orders/${o.id}`} className="row between listrow"><span><b>{o.order_number}</b><br /><small className="muted">{o.created_at.slice(0, 10)}</small></span><span className="badge">{statusText[o.status]}</span></Link>)}
        </div>
      )}

      <h2 className="h2" id="tolovlar">To‘lovlarim</h2>
      {myPays.length === 0 ? <p className="empty">Hali to‘lov yo‘q.</p> : <div className="card stack">{myPays.map((p) => <div key={p.id} className="row between listrow"><span><b>{p.plan_name}</b> · {money(p.amount)}<br /><small className="muted">{p.created_at.slice(0, 10)}</small></span><span className="badge">{payLabel[p.status] ?? p.status}</span></div>)}</div>}

      <h2 className="h2" id="faoliyat">So‘nggi faoliyat</h2>
      {timeline.length === 0 ? <p className="empty">Faoliyat hali yo‘q.</p> : <ol className="timeline">{timeline.map((t, i) => <li key={i}><span>{t.icon}</span><div><b>{t.text}</b><small className="muted"> · {t.at.slice(0, 10)}</small></div></li>)}</ol>}

      <h2 className="h2" id="sharh">Sharh qoldiring ★</h2>
      <ReviewForm initial={myReview[0] ? { rating: myReview[0].rating, body: myReview[0].body, role: myReview[0].author_role } : undefined} status={myReview[0] ? (myReview[0].is_published ? "published" : "pending") : undefined} />

      <h2 className="h2" id="saqlangan">Saqlanganlar ♥</h2>
      {saved.length === 0 ? <p className="empty">Loyiha yoki videoni "♡ Saqlash" bilan qo‘shing.</p> : (
        <div className="savedgrid">{saved.map((s) => (
          <Link key={s.kind + s.id} href={s.slug} className="saved"><div className="thumb">{s.cover ? <img src={s.cover} alt="" loading="lazy" /> : <span>{s.kind === "Media" ? "🎬" : "📁"}</span>}</div><small className="muted">{s.kind}</small><b>{s.title}</b></Link>))}</div>
      )}
    </section>
  );
}

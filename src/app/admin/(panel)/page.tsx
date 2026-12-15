import Link from "next/link";
import { AreaChart, Spark } from "@/components/admin/chart";
import { Icon, type IconName } from "@/components/ui/icons";
import { HeroLogo } from "@/components/ui/logo";
import { Attention } from "@/components/admin/attention";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { requireAdmin } from "@/lib/auth";
import { count, list, sb } from "@/lib/supabase";

const periods = [[7, "7 kun"], [30, "30 kun"], [90, "90 kun"], [365, "Yil"]] as const;
const actions: Record<string, string> = { INSERT: "qo‘shildi", UPDATE: "yangilandi", DELETE: "o‘chirildi" };
const when = (s: string) => new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" }).format(new Date(s));

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { token } = await requireAdmin();
  const requested = Number((await searchParams).days);
  const days = periods.find(([d]) => d === requested)?.[0] ?? 7;
  const rpc = async <T,>(name: string): Promise<T[]> => {
    const res = await sb(`/rest/v1/rpc/${name}`, { token, method: "POST", body: JSON.stringify({ p_days: days }) });
    return res.ok ? res.json() : [];
  };
  const [projects, newOrders, media, clients, views, top, orders, log] = await Promise.all([
    count("projects?select=id", { token }), count("orders?select=id&status=eq.NEW", { token }),
    count("media_items?select=id", { token }), count("clients?select=id", { token }),
    rpc<{ day: string; views: number }>("daily_views"), rpc<{ path: string; views: number }>("top_paths"),
    list<{ id: string; order_number: string; name: string; status: string; created_at: string; services: { title: string } | null }>("orders?select=id,order_number,name,status,created_at,services(title)&order=created_at.desc&limit=5", { token }),
    list<{ id: number; action: string; entity: string; created_at: string }>("audit_logs?select=*&order=created_at.desc&limit=6", { token }),
  ]);
  // So'nggi 14 kunlik haqiqiy qo'shilishlar (mini grafik va "+N" uchun)
  const since = new Date(Date.now() - 14 * 86400_000).toISOString();
  const series = async (table: string) => {
    const rows = await list<{ created_at: string }>(`${table}?select=created_at&created_at=gte.${since}&limit=1000`, { token });
    const values = Array<number>(14).fill(0);
    for (const r of rows) values[Math.min(13, Math.max(0, Math.floor((Date.parse(r.created_at) - Date.parse(since)) / 86400_000)))]++;
    return values;
  };
  const [projectSeries, orderSeries, mediaSeries] = await Promise.all([series("projects"), series("orders"), series("media_items")]);
  const week = (v: number[]) => v.slice(7).reduce((a, b) => a + b, 0);
  const visits = views.map((v) => Number(v.views));
  const stats: { label: string; value: number; icon: IconName; color: string; spark: number[]; added?: number }[] = [
    { label: "Jami loyihalar", value: projects, icon: "folder", color: "#8a5cff", spark: projectSeries, added: week(projectSeries) },
    { label: "Yangi buyurtmalar", value: newOrders, icon: "cart", color: "#a45cff", spark: orderSeries, added: week(orderSeries) },
    { label: `Sayt tashriflari (${days} kun)`, value: visits.reduce((a, b) => a + b, 0), icon: "eye", color: "#1fd8a4", spark: visits },
    { label: "Jami media", value: media, icon: "play", color: "#ff9f1f", spark: mediaSeries, added: week(mediaSeries) },
  ];
  const quick: [string, string, string, IconName, string][] = [["/admin/projects/new", "Loyiha qo‘shish", "Yangi loyiha yaratish", "plus", "#8a5cff"], ["/admin/media/new", "Video yuklash", "Media qo‘shish", "play", "#8b4dff"], ["/admin/blog/new", "Maqola yozish", "Blog post qo‘shish", "doc", "#12b39a"], ["/admin/services/new", "Xizmat qo‘shish", "Yangi xizmat", "gear", "#f59a12"]];
  const today = new Intl.DateTimeFormat("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short" }).format(new Date());
  return (
    <div className="stack page" style={{ gap: 18 }}>
      <LiveRefresh seconds={30} />
      <div className="welcome">
        <div><h1 className="h2">👋 Xush kelibsiz!</h1><p className="muted">VITRINO boshqaruv markaziga xush kelibsiz. Bu yerda barcha loyiha va jarayonlarni boshqarasiz. Mijozlar: {clients}</p><p className="small"><Link className="link" href="/admin/banners">📢 Reklama bannerlari</Link> · <Link className="link" href="/admin/bot-orders">🏭 Bot Factory</Link> · <Link className="link" href="/admin/devices">📱 Qurilmalar</Link></p></div>
        <div className="welcome-art" aria-hidden="true"><HeroLogo /></div>
        <span className="chip" style={{ cursor: "default" }}>📅 Bugun: {today}</span>
      </div>
      <Attention token={token} />
      <div className="grid four">
        {stats.map((x) => (
          <div key={x.label} className="card neon hover" style={{ "--c": x.color } as React.CSSProperties}>
            <div className="stat"><span className="icon-box" style={{ background: `linear-gradient(135deg,${x.color},${x.color}88)` }}><Icon name={x.icon} size={24} /></span><div><b>{x.value}</b><span className="muted small">{x.label}</span></div>
              {x.added ? <span className="delta" title="So‘nggi 7 kunda qo‘shilgan">↑ +{x.added}</span> : null}</div>
            <Spark values={x.spark} color={x.color} />
          </div>
        ))}
      </div>
      <div className="dash">
        <section className="card stack">
          <div className="row between"><h2 className="h3">📊 Tashriflar statistikasi</h2><div className="row">{periods.map(([d, t]) => <Link key={d} href={`/admin?days=${d}`} className={d === days ? "chip on" : "chip"}>{t}</Link>)}</div></div>
          <AreaChart data={views.map((v) => ({ day: v.day, views: Number(v.views) }))} />
        </section>
        <section className="card stack"><h2 className="h3">⚡ Tez amallar</h2><div className="quick">{quick.map(([h, t, d, i, c]) => <Link key={h} href={h} className="hover neon" style={{ "--c": c } as React.CSSProperties}><span className="icon-box" style={{ background: c, width: 36, height: 36, borderRadius: 12 }}><Icon name={i} size={18} /></span><span>{t}<br /><span className="muted">{d}</span></span><span className="go-dot"><Icon name="arrow" size={13} /></span></Link>)}</div></section>
        <section className="card stack">
          <div className="row between"><h2 className="h3">🛒 So‘nggi buyurtmalar</h2><Link href="/admin/orders" className="btn sm">Barchasini ko‘rish →</Link></div>
          {orders.length ? (
            <div className="table"><table><thead><tr><th>#</th><th>Raqam</th><th>Mijoz</th><th>Xizmat turi</th><th>Holat</th><th>Sana</th><th>Amallar</th></tr></thead>
              <tbody>{orders.map((o, i) => <tr key={o.id}><td>{i + 1}</td><td className="muted">{o.order_number}</td><td><span className="row" style={{ flexWrap: "nowrap" }}><span className="avatar sm">{o.name[0]}</span>{o.name}</span></td><td>{o.services?.title ?? "—"}</td><td><span className={`badge s-${o.status}`}>{o.status}</span></td><td>{when(o.created_at)}</td><td><Link href={`/admin/orders?q=${o.order_number}`} aria-label="Ko‘rish"><Icon name="eye" size={18} /></Link></td></tr>)}</tbody></table></div>
          ) : <p className="empty">Hali buyurtma yo‘q.</p>}
        </section>
        <section className="card stack">
          <div className="row between"><h2 className="h3">🔔 Faoliyat yangiliklari</h2><span className="small" style={{ color: "#1fd8a4" }}>● {log.length} ta</span></div>
          {log.length ? log.map((l) => <div key={l.id} className="row feed"><span className="icon-box"><Icon name={l.entity === "orders" ? "cart" : l.entity === "media_items" ? "play" : l.entity === "clients" ? "users" : "doc"} size={17} /></span><p className="small"><b>{l.entity}</b> {actions[l.action]}<br /><span className="muted">{when(l.created_at)}</span></p></div>) : <p className="muted small">Hozircha bo‘sh.</p>}
          {top.length > 0 && <><h2 className="h3">Mashhur sahifalar</h2>{top.map((t) => <p key={t.path} className="row between small"><span>{t.path}</span><b>{t.views}</b></p>)}</>}
        </section>
      </div>
    </div>
  );
}

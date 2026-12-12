import type { Metadata } from "next";
import Link from "next/link";
import { CustomerLogin } from "@/components/forms/customer-login";
import { statusText } from "@/config/status";
import { customerLogout } from "@/features/customer/actions";
import { getCustomer } from "@/lib/customer";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Hisobim", robots: { index: false } };

export default async function AccountPage() {
  const c = await getCustomer();
  if (!c) return <section className="section two"><div className="stack"><h1 className="h1">Mening <span className="grad">hisobim</span></h1><p className="muted">Buyurtmalaringiz, suhbat va saqlangan loyihalar shu yerda.</p></div><CustomerLogin next="/account" /></section>;
  if (c.blocked) return <section className="section"><div className="card stack" role="alert"><h1 className="h2">Hisobingiz bloklangan</h1><form action={customerLogout}><button className="btn">Chiqish</button></form></div></section>;

  const [orders, favs] = await Promise.all([
    list<{ id: string; order_number: string; status: string; created_at: string; services: { title: string } | null }>(`orders?select=id,order_number,status,created_at,services(title)&user_id=eq.${c.id}&order=created_at.desc`, { service: true }),
    list<{ kind: "project" | "media"; item_id: string }>(`favorites?select=kind,item_id&user_id=eq.${c.id}&order=created_at.desc`, { service: true }),
  ]);
  const ids = (k: string) => favs.filter((f) => f.kind === k).map((f) => f.item_id).join(",");
  const [projects, media] = await Promise.all([
    ids("project") ? list<{ id: string; slug: string; title: string }>(`projects?select=id,slug,title&id=in.(${ids("project")})`) : [],
    ids("media") ? list<{ id: string; slug: string; title: string }>(`media_items?select=id,slug,title&id=in.(${ids("media")})`) : [],
  ]);
  return (
    <section className="section stack">
      <div className="row between"><div><h1 className="h1">Salom, <span className="grad">{c.name.split(" ")[0] || "mehmon"}</span> 👋</h1><p className="muted">{c.email}</p></div>
        <form action={customerLogout}><button className="btn sm">Chiqish</button></form></div>
      <div className="two">
        <div className="card stack"><h2 className="h3">Buyurtmalarim</h2>
          {orders.length ? orders.map((o) => (
            <Link key={o.id} href={`/account/orders/${o.id}`} className="row between listrow"><span><b>{o.order_number}</b><br /><small className="muted">{o.services?.title ?? "Xizmat tanlanmagan"} · {o.created_at.slice(0, 10)}</small></span><span className="badge">{statusText[o.status]}</span></Link>
          )) : <p className="empty">Hali buyurtma yo‘q.</p>}
          <Link href="/order" className="btn primary" style={{ alignSelf: "start" }}>Yangi buyurtma</Link>
        </div>
        <div className="card stack"><h2 className="h3">Saqlanganlar ♥</h2>
          {projects.map((p) => <Link key={p.id} className="link" href={`/projects/${p.slug}`}>📁 {p.title}</Link>)}
          {media.map((m) => <Link key={m.id} className="link" href={`/media?item=${m.slug}`}>🎬 {m.title}</Link>)}
          {!projects.length && !media.length && <p className="empty">Loyiha yoki videoni "♡ Saqlash" bilan qo‘shing.</p>}
        </div>
      </div>
    </section>
  );
}

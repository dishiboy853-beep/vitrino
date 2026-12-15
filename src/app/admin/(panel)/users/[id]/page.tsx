import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/ui/submit-button";
import { statusText } from "@/config/status";
import { blockUser, deleteAccount, deleteNotice, moderateReview, unblockUser, warnUser } from "@/features/customer/admin-actions";
import { requireAdmin } from "@/lib/auth";
import { list, sb } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type U = { id: string; email: string | null; created_at: string; last_sign_in_at: string | null; app_metadata?: { provider?: string; providers?: string[] }; user_metadata?: { full_name?: string; name?: string; avatar_url?: string; picture?: string } };

export default async function UserDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string; err?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const { token } = await requireAdmin();
  const res = await sb(`/auth/v1/admin/users/${id}`, { service: true });
  if (!res.ok) notFound();
  const u = (await res.json()) as U;
  const name = u.user_metadata?.full_name ?? u.user_metadata?.name ?? "—";
  const pic = u.user_metadata?.avatar_url ?? u.user_metadata?.picture ?? "";
  const [orders, reviews, favs, notices, block] = await Promise.all([
    list<{ id: string; order_number: string; status: string; created_at: string }>(`orders?select=id,order_number,status,created_at&user_id=eq.${id}&order=created_at.desc&limit=50`, { service: true }),
    list<{ rating: number; body: string; is_published: boolean; created_at: string }>(`reviews?select=rating,body,is_published,created_at&user_id=eq.${id}`, { service: true }).catch(() => []),
    list<{ item_id: string }>(`favorites?select=item_id&user_id=eq.${id}`, { service: true }),
    list<{ id: string; kind: string; body: string; read_at: string | null; created_at: string }>(`user_notices?select=id,kind,body,read_at,created_at&user_id=eq.${id}&order=created_at.desc&limit=30`, { service: true }).catch(() => []),
    list<{ reason: string | null; until?: string | null }>(`blocked_users?select=reason,until&user_id=eq.${id}`, { token }).catch(() => []),
  ]);
  const b = block[0];
  const blocked = !!b && (!b.until || new Date(b.until) > new Date());
  const rv = reviews[0];
  return (
    <div className="stack page">
      <Link href="/admin/users" className="link">← Foydalanuvchilar</Link>
      <div className="card row" style={{ gap: 16, alignItems: "center" }}>
        <div className="avatar-xl sm">{pic ? <img src={pic} alt="" referrerPolicy="no-referrer" /> : name[0]?.toUpperCase()}</div>
        <div className="stack" style={{ gap: 2 }}><h1 className="h2">{name}</h1><span className="muted">{u.email}</span>
          <small className="muted">Ro‘yxatdan: {u.created_at.slice(0, 10)} · Oxirgi kirish: {u.last_sign_in_at?.slice(0, 10) ?? "—"} · {(u.app_metadata?.providers ?? [u.app_metadata?.provider]).join(", ")}</small></div>
        <span className={blocked ? "badge danger" : "badge"} style={{ marginLeft: "auto" }}>{blocked ? `Bloklangan${b?.until ? ` (${new Date(b.until).toLocaleDateString("uz")} gacha)` : ""}` : "Faol"}</span>
      </div>
      {sp.sent && <p className="toast" role="status">Xabar yuborildi ✅ Mijoz kabinetida ko‘radi.</p>}
      {sp.err && <p className="error" role="alert">{sp.err === "confirm" ? "Email noto‘g‘ri yozildi, hisob o‘chirilmadi." : "O‘chirib bo‘lmadi."}</p>}
      <div className="kpis"><div className="kpi"><b>{orders.length}</b><span>Buyurtma</span></div><div className="kpi"><b>{favs.length}</b><span>Saqlangan</span></div><div className="kpi"><b>{notices.length}</b><span>Xabar/ogohlantirish</span></div><div className="kpi"><b>{rv ? rv.rating : "—"}</b><span>Sharh bahosi</span></div></div>

      <div className="grid-2">
        <div className="card stack"><h3 className="h3">Ogohlantirish / xabar yuborish</h3>
          <form action={warnUser.bind(null, id)} className="stack">
            <select name="kind" className="input"><option value="warning">⚠️ Ogohlantirish</option><option value="info">ℹ️ Oddiy xabar</option></select>
            <textarea name="body" className="input" rows={3} maxLength={500} required placeholder="Masalan: Iltimos, buyurtma tavsifida haqoratli so‘z ishlatmang." />
            <SubmitButton className="btn primary">Yuborish</SubmitButton></form>
          {notices.length > 0 && <div className="stack" style={{ gap: 6 }}>{notices.map((n) => (
            <div key={n.id} className="row between listrow"><span><small className="muted">{n.created_at.slice(0, 10)} · {n.kind === "warning" ? "⚠️" : "ℹ️"} {n.read_at ? "o‘qilgan" : "o‘qilmagan"}</small><br />{n.body}</span>
              <form action={deleteNotice.bind(null, id, n.id)}><button className="btn sm">O‘chirish</button></form></div>))}</div>}
        </div>
        <div className="card stack"><h3 className="h3">Bloklash</h3>
          {blocked ? <><p>Sabab: {b?.reason ?? "—"}</p><form action={unblockUser.bind(null, id)}><SubmitButton className="btn primary">Blokdan chiqarish</SubmitButton></form></>
            : <form action={blockUser.bind(null, id)} className="stack"><input name="reason" className="input" maxLength={300} placeholder="Sabab" />
              <select name="days" className="input" defaultValue="7"><option value="1">1 kunga</option><option value="7">7 kunga</option><option value="30">30 kunga</option><option value="forever">Doimiy</option></select>
              <SubmitButton className="btn danger">Bloklash</SubmitButton></form>}
        </div>
      </div>

      <div className="card stack"><h3 className="h3">Sharh</h3>
        {rv ? <><p>{"★".repeat(rv.rating)}<span className="muted">{"★".repeat(5 - rv.rating)}</span> · {rv.is_published ? "✅ Saytda ko‘rinadi" : "⏳ Tasdiq kutmoqda"}</p><p>{rv.body}</p>
          <div className="row">{rv.is_published ? <form action={moderateReview.bind(null, id, "hide")}><button className="btn sm">Yashirish</button></form> : <form action={moderateReview.bind(null, id, "publish")}><button className="btn sm primary">Tasdiqlash</button></form>}
            <form action={moderateReview.bind(null, id, "delete")}><button className="btn sm danger">O‘chirish</button></form></div></>
          : <p className="empty">Sharh yozmagan.</p>}</div>

      <div className="card stack"><h3 className="h3">Buyurtmalar</h3>
        {orders.length ? orders.map((o) => <Link key={o.id} href={`/admin/orders/${o.id}`} className="row between listrow"><span><b>{o.order_number}</b> <small className="muted">{o.created_at.slice(0, 10)}</small></span><span className="badge">{statusText[o.status] ?? o.status}</span></Link>) : <p className="empty">Buyurtma yo‘q.</p>}</div>

      <details className="card stack"><summary className="danger">Xavfli zona: hisobni o‘chirish</summary>
        <p className="muted small">Hisob butunlay o‘chadi (saqlanganlar, sharh va xabarlar bilan). Buyurtmalar tarixi saqlanadi. Tasdiqlash uchun foydalanuvchi emailini yozing.</p>
        <form action={deleteAccount.bind(null, id)} className="row"><input name="confirm" className="input" placeholder={u.email ?? "email"} autoComplete="off" required /><SubmitButton className="btn danger">Butunlay o‘chirish</SubmitButton></form></details>
    </div>
  );
}

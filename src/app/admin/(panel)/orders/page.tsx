import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { bulkSetStatus } from "@/features/admin/extra-actions";
import { setOrderStatus } from "@/features/admin/actions";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { requireAdmin } from "@/lib/auth";
import { list, sb } from "@/lib/supabase";

const statuses = ["NEW", "REVIEWING", "CONTACTED", "NEGOTIATION", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
type Order = { id: string; order_number: string; name: string; phone: string; telegram: string | null; email: string | null; description: string; budget: string | null; deadline: string | null; status: string; created_at: string; order_files: { storage_path: string; file_name: string }[] };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { token } = await requireAdmin();
  const sp = await searchParams;
  const q = (sp.q ?? "").replace(/[,()*%\\:"]/g, " ").trim().slice(0, 60);
  const status = statuses.includes(sp.status ?? "") ? sp.status! : "";
  const filter = `${status ? `&status=eq.${status}` : ""}${q ? `&or=${encodeURIComponent(`(order_number.ilike.*${q}*,name.ilike.*${q}*,phone.ilike.*${q}*)`)}` : ""}`;
  const orders = await list<Order>(`orders?select=*,order_files(storage_path,file_name)&order=created_at.desc&limit=100${filter}`, { token });
  // Maxfiy fayllar uchun 10 daqiqalik havola
  const links = new Map<string, string>();
  await Promise.all(orders.flatMap((o) => o.order_files).map(async (f) => {
    const res = await sb(`/storage/v1/object/sign/order-files/${f.storage_path}`, { token, method: "POST", body: JSON.stringify({ expiresIn: 600 }) });
    if (res.ok) links.set(f.storage_path, `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1${(await res.json()).signedURL}`);
  }));
  return (
    <div className="stack page">
      <LiveRefresh seconds={20} />
      <div className="row between"><h1 className="h2">Buyurtmalar</h1><span className="row"><Link className="btn sm" href="/admin/board">Doska</Link><a className="btn sm" href="/admin/export-csv?t=orders">⬇ CSV</a></span></div>
      <form className="row">
        <input className="input" style={{ maxWidth: 260 }} name="q" defaultValue={q} placeholder="Qidirish..." aria-label="Qidirish" />
        <select className="input" style={{ maxWidth: 200 }} name="status" defaultValue={status} aria-label="Holat"><option value="">Barcha holatlar</option>{statuses.map((s) => <option key={s}>{s}</option>)}</select>
        <SubmitButton className="btn sm">Filtrlash</SubmitButton>
      </form>
      {orders.length === 0 && <p className="empty">Buyurtma topilmadi.</p>}
      <form id="bulk" action={bulkSetStatus} className="row card bulkbar"><span className="small">Tanlanganlar uchun:</span><select className="input" style={{ maxWidth: 200 }} name="status" aria-label="Holat">{statuses.map((s) => <option key={s}>{s}</option>)}</select><SubmitButton className="btn sm primary">Holatni qo‘llash</SubmitButton></form>
      {orders.map((o) => (
        <article key={o.id} className="card stack">
          <div className="row between"><span className="row" style={{ gap: 10, flexWrap: "nowrap" }}><input type="checkbox" form="bulk" name="ids" value={o.id} aria-label={`${o.order_number} ni tanlash`} /><Link href={`/admin/orders/${o.id}`}><b>{o.order_number} · {o.name}</b></Link></span><span className="badge">{o.status}</span></div>
          <p className="small muted">{o.phone}{o.telegram ? ` · ${o.telegram}` : ""}{o.email ? ` · ${o.email}` : ""} · {o.created_at.slice(0, 10)}</p>
          <p className="prose small">{o.description}</p>
          <p className="small muted">Budjet: {o.budget ?? "—"} · Muddat: {o.deadline ?? "—"}</p>
          {o.order_files.map((f) => links.has(f.storage_path) && <a key={f.storage_path} className="link small" href={links.get(f.storage_path)} target="_blank" rel="noopener noreferrer">📎 {f.file_name}</a>)}
          <form action={setOrderStatus.bind(null, o.id)} className="row">
            <select key={o.status} className="input" style={{ maxWidth: 200 }} name="status" defaultValue={o.status} aria-label="Yangi holat">{statuses.map((s) => <option key={s}>{s}</option>)}</select>
            <SubmitButton className="btn sm primary">Holatni saqlash</SubmitButton>
          </form>
        </article>
      ))}
    </div>
  );
}

import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

export default async function ClientsPage() {
  const { token } = await requireAdmin();
  const clients = await list<{ id: string; name: string; phone: string; telegram: string | null; orders: { id: string }[] }>("clients?select=id,name,phone,telegram,orders(id)&order=created_at.desc&limit=200", { token });
  return (
    <div className="stack page">
      <div className="row between"><h1 className="h2">Mijozlar</h1><a className="btn sm" href="/admin/export-csv?t=clients">⬇ CSV</a></div>
      {clients.length ? (
        <div className="card table"><table><thead><tr><th>Ism</th><th>Telefon</th><th>Telegram</th><th>Buyurtmalar</th></tr></thead>
          <tbody>{clients.map((c) => <tr key={c.id}><td><Link className="link" href={`/admin/clients/${c.id}`}>{c.name}</Link></td><td>{c.phone}</td><td>{c.telegram ?? "—"}</td><td><Link className="link" href={`/admin/orders?q=${encodeURIComponent(c.phone)}`}>{c.orders.length} ta</Link></td></tr>)}</tbody></table></div>
      ) : <p className="empty">Mijozlar buyurtmalardan avtomatik qo‘shiladi.</p>}
    </div>
  );
}

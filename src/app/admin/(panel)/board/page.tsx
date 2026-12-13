import { Kanban, type Card } from "@/components/admin/kanban";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

export default async function BoardPage() {
  const { token } = await requireAdmin();
  const orders = await list<Card>("orders?select=id,order_number,name,phone,status&order=created_at.desc&limit=300", { token });
  return (
    <div className="stack page">
      <LiveRefresh seconds={20} />
      <div className="row between"><h1 className="h2">Buyurtmalar doskasi</h1><a className="btn sm" href="/admin/export-csv?t=orders">⬇ CSV</a></div>
      <p className="muted small">Kartani boshqa ustunga sudrang (telefonda — kartadagi ro‘yxatdan tanlang).</p>
      {orders.length ? <Kanban key={orders.map((o) => o.id + o.status).join()} initial={orders} /> : <p className="empty">Hozircha buyurtma yo‘q.</p>}
    </div>
  );
}

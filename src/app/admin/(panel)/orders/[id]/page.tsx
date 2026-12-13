import Link from "next/link";
import { notFound } from "next/navigation";
import { statusText } from "@/config/status";
import { replyToOrder } from "@/features/admin/extra-actions";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

type Order = { id: string; order_number: string; name: string; phone: string; email: string | null; telegram: string | null; description: string; status: string; client_id: string | null; user_id: string | null; created_at: string };

export default async function OrderChat({ params }: { params: Promise<{ id: string }> }) {
  const { token } = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [order] = await list<Order>(`orders?select=*&id=eq.${id}`, { token });
  if (!order) notFound();
  const [msgs, events] = await Promise.all([
    list<{ id: string; sender: string; body: string; created_at: string }>(`order_messages?select=*&order_id=eq.${id}&order=created_at`, { token }),
    list<{ id: string; status: string; created_at: string }>(`order_events?select=*&order_id=eq.${id}&order=created_at`, { token }),
  ]);
  return (
    <div className="stack page">
      <LiveRefresh seconds={10} />
      <div className="row between"><h1 className="h2">{order.order_number}</h1><Link className="link" href="/admin/orders">← Buyurtmalar</Link></div>
      <div className="card stack">
        <p><b>{order.name}</b> · {order.phone}{order.email ? ` · ${order.email}` : ""} · <span className="badge">{statusText[order.status]}</span></p>
        <p className="prose small">{order.description}</p>
        {order.client_id && <Link className="link small" href={`/admin/clients/${order.client_id}`}>Mijoz kartochkasi →</Link>}
        <p className="small muted">{order.user_id ? "Hisob orqali berilgan" : "Hisobsiz (eski) buyurtma — suhbat mijozga ko‘rinmaydi"}</p>
      </div>
      <div className="card stack">
        <h2 className="h3">Suhbat</h2>
        {msgs.length === 0 && <p className="empty">Hali xabar yo‘q.</p>}
        <div className="chat">{msgs.map((m) => <div key={m.id} className={m.sender === "admin" ? "bubble me" : "bubble"}><span>{m.body}</span><small>{m.sender === "admin" ? "Siz" : "Mijoz"} · {m.created_at.slice(0, 16).replace("T", " ")}</small></div>)}</div>
        <form action={replyToOrder.bind(null, id)} className="row" style={{ flexWrap: "nowrap" }}>
          <input className="input" name="body" required maxLength={2000} placeholder="Javob yozing..." aria-label="Javob" />
          <button className="btn primary">Yuborish</button>
        </form>
      </div>
      <div className="card stack"><h2 className="h3">Holatlar tarixi</h2>{events.map((e) => <p key={e.id} className="small">{e.created_at.slice(0, 16).replace("T", " ")} — {statusText[e.status] ?? e.status}</p>)}</div>
    </div>
  );
}

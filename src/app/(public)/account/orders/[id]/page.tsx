import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { Stepper } from "@/components/ui/stepper";
import { ChatForm } from "@/components/forms/chat-form";
import { statusText } from "@/config/status";
import { getCustomer } from "@/lib/customer";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Buyurtma", robots: { index: false } };

export default async function MyOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await getCustomer();
  if (!c || c.blocked || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  // Egalik tekshiruvi: faqat o'z buyurtmasi
  const [order] = await list<{ id: string; order_number: string; status: string; description: string; created_at: string }>(`orders?select=id,order_number,status,description,created_at&id=eq.${id}&user_id=eq.${c.id}`, { service: true });
  if (!order) notFound();
  const msgs = await list<{ id: string; sender: string; body: string; created_at: string }>(`order_messages?select=id,sender,body,created_at&order_id=eq.${id}&order=created_at`, { service: true });
  return (
    <section className="section stack">
      <LiveRefresh seconds={10} />
      <Link href="/account" className="link">← Hisobim</Link>
      <div className="card stack">
        <div className="row between"><h1 className="h2">{order.order_number}</h1><span className="badge">{statusText[order.status]}</span></div>
        <Stepper status={order.status} />
        <p className="prose small muted">{order.description}</p>
      </div>
      <div className="card stack"><h2 className="h3">Suhbat</h2>
        {msgs.length === 0 && <p className="empty">Savolingiz bo‘lsa, shu yerga yozing — javob berishadi.</p>}
        <div className="chat">{msgs.map((m) => <div key={m.id} className={m.sender === "customer" ? "bubble me" : "bubble"}><span>{m.body}</span><small>{m.sender === "customer" ? "Siz" : "VITRINO"} · {m.created_at.slice(0, 16).replace("T", " ")}</small></div>)}</div>
        <ChatForm orderId={id} />
      </div>
    </section>
  );
}

import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { notFound } from "next/navigation";
import { statusText } from "@/config/status";
import { addClientNote, deleteClientNote, saveClientMeta } from "@/features/admin/extra-actions";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

type Client = { id: string; name: string; phone: string; email: string | null; telegram: string | null; tags: string[]; is_important: boolean; follow_up_at: string | null };
const kinds: [string, string][] = [["note", "Eslatma"], ["call", "Qo‘ng‘iroq"], ["message", "Xabar"], ["meeting", "Uchrashuv"]];

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { token } = await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [client] = await list<Client>(`clients?select=*&id=eq.${id}`, { token });
  if (!client) notFound();
  const [notes, orders] = await Promise.all([
    list<{ id: string; kind: string; body: string; created_at: string }>(`client_notes?select=*&client_id=eq.${id}&order=created_at.desc`, { token }),
    list<{ id: string; order_number: string; status: string; created_at: string }>(`orders?select=id,order_number,status,created_at&client_id=eq.${id}&order=created_at.desc`, { token }),
  ]);
  return (
    <div className="stack page">
      <div className="row between"><h1 className="h2">{client.name}</h1><Link className="link" href="/admin/clients">← Mijozlar</Link></div>
      <div className="card stack">
        <p>{client.phone}{client.email ? ` · ${client.email}` : ""}{client.telegram ? ` · ${client.telegram}` : ""}</p>
        <form action={saveClientMeta.bind(null, id)} className="stack">
          <label className="field">Teglar (vergul bilan)<input name="tags" defaultValue={client.tags.join(", ")} placeholder="VIP, bot, qayta mijoz" /></label>
          <label className="field">Qayta bog‘lanish sanasi<input type="date" name="follow_up" defaultValue={client.follow_up_at?.slice(0, 10) ?? ""} /></label>
          <label className="check"><input type="checkbox" name="is_important" defaultChecked={client.is_important} /><span>Muhim mijoz ⭐</span></label>
          <SubmitButton className="btn sm primary" style={{ alignSelf: "start" }}>Saqlash</SubmitButton>
        </form>
      </div>
      <div className="card stack"><h2 className="h3">Buyurtmalar</h2>
        {orders.length ? orders.map((o) => <p key={o.id}><Link className="link" href={`/admin/orders/${o.id}`}>{o.order_number}</Link> <span className="badge">{statusText[o.status]}</span> <span className="muted small">{o.created_at.slice(0, 10)}</span></p>) : <p className="empty">Buyurtma yo‘q.</p>}
      </div>
      <div className="card stack"><h2 className="h3">Eslatmalar</h2>
        <form action={addClientNote.bind(null, id)} className="stack">
          <select className="input" name="kind" aria-label="Turi" style={{ maxWidth: 200 }}>{kinds.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          <textarea className="input" name="body" required maxLength={5000} placeholder="Nima haqida gaplashdingiz?" aria-label="Matn" />
          <SubmitButton className="btn sm primary" style={{ alignSelf: "start" }}>Qo‘shish</SubmitButton>
        </form>
        {notes.map((n) => (
          <div key={n.id} className="note"><span className="small muted">{kinds.find(([v]) => v === n.kind)?.[1]} · {n.created_at.slice(0, 16).replace("T", " ")}</span><p className="prose small">{n.body}</p>
            <form action={deleteClientNote.bind(null, id, n.id)}><SubmitButton className="btn sm danger">O‘chirish</SubmitButton></form></div>
        ))}
      </div>
    </div>
  );
}

import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

type Log = { id: number; action: string; entity: string; entity_id: string | null; actor_id: string | null; created_at: string };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entity?: string; action?: string }> }) {
  const { token } = await requireAdmin();
  const sp = await searchParams;
  const entity = (sp.entity ?? "").replace(/[^a-z_]/gi, "").slice(0, 40);
  const action = ["INSERT", "UPDATE", "DELETE"].includes(sp.action ?? "") ? sp.action! : "";
  const rows = await list<Log>(`audit_logs?select=*&order=created_at.desc&limit=100${entity ? `&entity=eq.${entity}` : ""}${action ? `&action=eq.${action}` : ""}`, { token });
  return (
    <div className="stack page">
      <div className="row between"><h1 className="h2">Audit jurnali</h1><a className="btn sm" href="/admin/export-csv?t=audit">⬇ CSV</a></div>
      <p className="muted small">Kim, nimani, qachon o‘zgartirgani. Jurnalni o‘zgartirib yoki o‘chirib bo‘lmaydi.</p>
      <form className="row">
        <input className="input" style={{ maxWidth: 220 }} name="entity" defaultValue={entity} placeholder="Jadval (masalan: orders)" aria-label="Jadval" />
        <select className="input" style={{ maxWidth: 180 }} name="action" defaultValue={action} aria-label="Amal"><option value="">Barcha amallar</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option></select>
        <button className="btn sm">Filtrlash</button>
      </form>
      {rows.length ? <div className="card table"><table><thead><tr><th>Vaqt</th><th>Amal</th><th>Jadval</th><th>ID</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td>{r.created_at.slice(0, 19).replace("T", " ")}</td><td><span className="badge">{r.action}</span></td><td>{r.entity}</td><td className="small muted">{r.entity_id?.slice(0, 8) ?? "—"}</td></tr>)}</tbody></table></div> : <p className="empty">Yozuv topilmadi.</p>}
    </div>
  );
}

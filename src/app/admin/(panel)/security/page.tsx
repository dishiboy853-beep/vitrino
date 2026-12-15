import { PasswordForm } from "@/components/admin/password-form";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

export default async function SecurityPage() {
  const { token } = await requireAdmin();
  const log = await list<{ id: number; action: string; entity: string; created_at: string }>("audit_logs?select=*&order=created_at.desc&limit=50", { token });
  return (
    <div className="stack page">
      <h1 className="h2">Xavfsizlik</h1>
      <p className="small"><a className="link" href="/admin/devices">📱 Ulangan qurilmalar ro‘yxati →</a></p>
      <PasswordForm />
      <section className="card table"><h2 className="h3">Audit log</h2>
        {log.length ? <table><tbody>{log.map((l) => <tr key={l.id}><td>{l.action}</td><td>{l.entity}</td><td>{l.created_at.slice(0, 16).replace("T", " ")} UTC</td></tr>)}</tbody></table> : <p className="muted small">Hozircha bo‘sh.</p>}
      </section>
    </div>
  );
}

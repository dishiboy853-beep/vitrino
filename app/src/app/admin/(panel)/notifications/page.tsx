import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { markNotificationsRead } from "@/features/admin/extra-actions";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

export default async function NotificationsPage() {
  const { token } = await requireAdmin();
  const [items, logs] = await Promise.all([
    list<{ id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }>("notifications?select=*&order=created_at.desc&limit=50", { token }),
    list<{ id: number; action: string; entity: string; created_at: string }>("audit_logs?select=id,action,entity,created_at&order=created_at.desc&limit=30", { token }),
  ]);
  const unread = items.filter((n) => !n.read_at).length;
  return (
    <div className="stack page">
      <LiveRefresh seconds={15} />
      <div className="row between"><h1 className="h2">Bildirishnomalar</h1>{unread > 0 && <form action={markNotificationsRead}><SubmitButton className="btn sm">Hammasini o‘qilgan qilish ({unread})</SubmitButton></form>}</div>
      {items.length === 0 ? <p className="empty">Yangi bildirishnoma yo‘q.</p> : (
        <div className="stack">{items.map((n) => (
          <div key={n.id} className={n.read_at ? "card notif" : "card notif unread"}>
            <b>{n.title}</b><span className="muted small">{n.body}</span><span className="small muted">{n.created_at.slice(0, 16).replace("T", " ")}</span>
            {n.link && <Link className="link small" href={n.link}>Ochish →</Link>}
          </div>))}</div>
      )}
      <h2 className="h3">So‘nggi faollik</h2>
      <div className="card stack">{logs.map((l) => <p key={l.id} className="small"><span className="muted">{l.created_at.slice(0, 16).replace("T", " ")}</span> — {l.action} · {l.entity}</p>)}{logs.length === 0 && <p className="empty">Faollik yo‘q.</p>}</div>
    </div>
  );
}

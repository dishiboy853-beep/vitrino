import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { quickTask, toggleTask } from "@/features/admin/extra-actions";
import { count, list } from "@/lib/supabase";

// "Diqqat talab qiladi": kechikkan buyurtma, muddati o'tgan vazifa, qayta bog'lanish kerak bo'lgan mijoz
export async function Attention({ token }: { token: string }) {
  const now = new Date().toISOString();
  const dayAgo = new Date(Date.now() - 864e5).toISOString();
  const [stale, overdue, followUps, tasks] = await Promise.all([
    count(`orders?select=id&status=eq.NEW&created_at=lt.${dayAgo}`, { token }),
    count(`tasks?select=id&status=neq.done&due_at=lt.${now}`, { token }),
    count(`clients?select=id&follow_up_at=lte.${now}`, { token }),
    list<{ id: string; title: string; due_at: string | null; priority: string }>("tasks?select=id,title,due_at,priority&status=neq.done&order=due_at.asc.nullslast&limit=6", { token }),
  ]);
  const items: [number, string, string][] = [[stale, "24 soatdan beri javobsiz buyurtma", "/admin/orders?status=NEW"], [overdue, "Muddati o‘tgan vazifa", "/admin/tasks"], [followUps, "Qayta bog‘lanish kerak mijoz", "/admin/clients"]];
  return (
    <div className="two attention">
      <div className="card stack">
        <h2 className="h3">🔔 Diqqat talab qiladi</h2>
        {items.every(([n]) => n === 0) ? <p className="empty">Hammasi nazorat ostida ✅</p> : items.filter(([n]) => n > 0).map(([n, t, h]) => <Link key={t} href={h} className="row between listrow"><span>{t}</span><span className="badge">{n}</span></Link>)}
      </div>
      <div className="card stack">
        <h2 className="h3">✅ Vazifalar</h2>
        {tasks.map((t) => (
          <form key={t.id} action={toggleTask.bind(null, t.id, true)} className="row between">
            <span className="small">{t.priority === "high" ? "🔥 " : ""}{t.title}{t.due_at && <span className={t.due_at < now ? "error" : "muted"}> · {t.due_at.slice(0, 10)}</span>}</span>
            <SubmitButton className="btn sm" aria-label="Bajarildi">✓</SubmitButton>
          </form>
        ))}
        {tasks.length === 0 && <p className="empty">Ochiq vazifa yo‘q.</p>}
        <form action={quickTask} className="row" style={{ flexWrap: "nowrap" }}>
          <input className="input" name="title" required maxLength={200} placeholder="Yangi vazifa..." aria-label="Vazifa" />
          <input className="input" type="date" name="due" aria-label="Muddat" style={{ maxWidth: 150 }} />
          <SubmitButton className="btn sm primary">+</SubmitButton>
        </form>
      </div>
    </div>
  );
}

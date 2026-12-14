import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

type Rec = { id: string; kind: string; amount: number; currency: "UZS" | "USD"; occurred_on: string; note: string | null };
const kindText: Record<string, string> = { payment: "To‘lov", advance: "Avans", contract: "Shartnoma", expense: "Xarajat" };
const money = (n: number, c: string) => `${new Intl.NumberFormat("uz").format(n)} ${c}`;

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { token } = await requireAdmin();
  const rows = await list<Rec>("finance_records?select=*&order=occurred_on.desc,created_at.desc&limit=500", { token });
  const cur = ["UZS", "USD"] as const;
  const sum = (c: string, kinds: string[], month?: string) => rows.filter((r) => r.currency === c && kinds.includes(r.kind) && (!month || r.occurred_on.startsWith(month))).reduce((a, r) => a + Number(r.amount), 0);
  const month = new Date().toISOString().slice(0, 7);
  const used = cur.filter((c) => rows.some((r) => r.currency === c));
  return (
    <div className="stack page">
      <div className="row between"><h1 className="h2">Moliya</h1><span className="row"><a className="btn sm" href="/admin/export-csv?t=finance">⬇ CSV</a><Link href="/admin/finance/new" className="btn primary">+ Qo‘shish</Link></span></div>
      {(await searchParams).saved && <p className="toast" role="status">Saqlandi ✅</p>}
      {used.length === 0 ? <p className="empty">Hozircha yozuv yo‘q. Birinchi to‘lov yoki xarajatni qo‘shing.</p> : (
        <div className="stats">
          {used.map((c) => (
            <div key={c} className="card stack">
              <span className="muted small">{c} · jami</span>
              <b className="h3">Kirim: {money(sum(c, ["payment", "advance"]), c)}</b>
              <span className="small">Xarajat: {money(sum(c, ["expense"]), c)}</span>
              <span className="small">Foyda: <b>{money(sum(c, ["payment", "advance"]) - sum(c, ["expense"]), c)}</b></span>
              <span className="small muted">Shartnomalar: {money(sum(c, ["contract"]), c)} · Bu oy kirim: {money(sum(c, ["payment", "advance"], month), c)}</span>
            </div>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div className="card table"><table><thead><tr><th>Sana</th><th>Turi</th><th>Summa</th><th>Izoh</th><th></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{r.occurred_on}</td><td><span className="badge">{kindText[r.kind]}</span></td><td>{money(Number(r.amount), r.currency)}</td><td>{r.note ?? "—"}</td><td><Link className="link" href={`/admin/finance/${r.id}`}>Tahrirlash</Link></td></tr>)}</tbody></table></div>
      )}
    </div>
  );
}

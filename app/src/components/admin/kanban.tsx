"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { STATUSES, statusText } from "@/config/status";
import { moveOrder } from "@/features/admin/board-actions";

export type Card = { id: string; order_number: string; name: string; status: string; phone: string };

export function Kanban({ initial }: { initial: Card[] }) {
  const [cards, setCards] = useState(initial);
  const [error, setError] = useState("");
  const [over, setOver] = useState("");
  const [, start] = useTransition();

  function move(id: string, status: string) {
    const prev = cards;
    if (prev.find((c) => c.id === id)?.status === status) return;
    setCards(prev.map((c) => (c.id === id ? { ...c, status } : c)));
    setError("");
    start(async () => { const ok = await moveOrder(id, status).catch(() => false); if (!ok) { setCards(prev); setError("Holat o‘zgarmadi."); } });
  }

  return (
    <>
      {error && <p className="toast error" role="alert">{error}</p>}
      <div className="board">
        {STATUSES.map((s) => (
          <section key={s} className={over === s ? "col over" : "col"} aria-label={statusText[s]}
            onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver("")}
            onDrop={(e) => { e.preventDefault(); setOver(""); const id = e.dataTransfer.getData("text/plain"); if (id) move(id, s); }}>
            <h3 className="small"><span>{statusText[s]}</span><span className="count">{cards.filter((c) => c.status === s).length}</span></h3>
            {cards.filter((c) => c.status === s).map((c) => (
              <article key={c.id} className="kcard" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}>
                <Link href={`/admin/orders/${c.id}`}><b>{c.order_number}</b></Link>
                <span className="small">{c.name}</span><span className="small muted">{c.phone}</span>
                <select aria-label="Holatni o‘zgartirish" value={c.status} onChange={(e) => move(c.id, e.target.value)}>{STATUSES.map((x) => <option key={x} value={x}>{statusText[x]}</option>)}</select>
              </article>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}

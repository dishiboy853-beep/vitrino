"use client";
import { useEffect, useState } from "react";

export type Review = { id: string; author_name: string; author_role: string | null; body: string; rating: number };

// Haqiqiy sharhlar karuseli (faqat bazadagi nashr qilingan sharhlar)
export function Testimonials({ items }: { items: Review[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((x) => (x + 1) % items.length), 7000);
    return () => clearInterval(t);
  }, [items.length]);
  const r = items[i];
  if (!r) return null;
  return (
    <div className="card testi" aria-live="polite">
      <div className="avatar-xl sm">{r.author_name[0]?.toUpperCase()}</div>
      <figure key={r.id} className="stack testi-body">
        <blockquote>“{r.body}”</blockquote>
        <figcaption><b>{r.author_name}</b>{r.author_role && <small className="muted"> · {r.author_role}</small>}<span className="grad stars" aria-label={`Baho ${r.rating}`}> {"★".repeat(r.rating)}</span></figcaption>
      </figure>
      {items.length > 1 && <div className="dots">{items.map((x, n) => <button key={x.id} type="button" aria-label={`${n + 1}-sharh`} aria-current={n === i} onClick={() => setI(n)} />)}</div>}
    </div>
  );
}

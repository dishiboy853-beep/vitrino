"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { adminSearch, type Hit } from "@/features/admin/extra-actions";

const pages: Hit[] = [
  ["/admin", "Boshqaruv"], ["/admin/orders", "Buyurtmalar"], ["/admin/board", "Buyurtmalar doskasi"], ["/admin/clients", "Mijozlar"], ["/admin/users", "Foydalanuvchilar"],
  ["/admin/bots", "Telegram botlar"], ["/admin/tasks", "Vazifalar"], ["/admin/finance", "Moliya"], ["/admin/notifications", "Bildirishnomalar"], ["/admin/audit", "Audit jurnali"], ["/admin/site-mode", "Sayt rejimi"], ["/admin/health", "Tizim tekshiruvi"], ["/admin/projects", "Loyihalar"],
  ["/admin/media", "Media markazi"], ["/admin/services", "Xizmatlar"], ["/admin/analytics", "Analitika"], ["/admin/design", "Sayt dizayni"], ["/admin/security", "Xavfsizlik"],
].map(([href, title]) => ({ href, title, sub: "Sahifa" }));

// ⌘K / Ctrl+K: tez o'tish va qidiruv
export function Palette() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);
  useEffect(() => {
    if (q.trim().length < 2) return;
    let stale = false;
    const t = setTimeout(() => { adminSearch(q).then((r) => { if (!stale) setHits(r); }).catch(() => {}); }, 250);
    return () => { stale = true; clearTimeout(t); };
  }, [q]);

  const local = pages.filter((p) => p.title.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6);
  const all = [...local, ...(q.trim().length >= 2 ? hits : [])];
  const go = (href: string) => { setOpen(false); setQ(""); router.push(href); };
  return (
    <>
      <button type="button" className="round" aria-label="Qidiruv va tez o‘tish (Ctrl+K)" onClick={() => setOpen(true)}>⌘K</button>
      <dialog ref={dialog} className="viewer palette" onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }} aria-label="Tez qidiruv">
        <input className="input" autoFocus placeholder="Sahifa, buyurtma yoki mijoz..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Qidirish"
          onKeyDown={(e) => { if (e.key === "Enter" && all[0]) go(all[0].href); }} />
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: "12px 0 0" }}>
          {all.map((h) => <li key={h.href}><button type="button" className="hit" onClick={() => go(h.href)}><b>{h.title}</b><span className="muted small">{h.sub}</span></button></li>)}
          {all.length === 0 && <li className="muted small">Hech narsa topilmadi.</li>}
        </ul>
      </dialog>
    </>
  );
}

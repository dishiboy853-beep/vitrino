import Link from "next/link";
import { notFound } from "next/navigation";
import { resources } from "@/config/resources";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

export default async function ResourcePage({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { token } = await requireAdmin();
  const { resource: slug } = await params;
  if (!Object.hasOwn(resources, slug)) notFound();
  const res = resources[slug];
  const rows = await list(`${res.table}?select=*&order=${res.order}&limit=200`, { token });
  const state = (r: Record<string, unknown>) => String(r.status ?? (r.is_visible ?? r.is_published ? "ko‘rinadi" : "yashirin"));
  return (
    <div className="stack page">
      <div className="row between"><h1 className="h2">{res.title}</h1><Link href={`/admin/${slug}/new`} className="btn primary">+ Qo‘shish</Link></div>
      {(await searchParams).saved && <p className="toast" role="status">Saqlandi ✅</p>}
      {rows.length ? (
        <div className="card table"><table><thead><tr><th>Nomi</th><th>Holat</th><th>Amal</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><td>{String(r[res.titleField])}</td><td><span className="badge">{state(r)}</span></td><td><Link className="link" href={`/admin/${slug}/${r.id}`}>Tahrirlash</Link></td></tr>)}</tbody></table></div>
      ) : <p className="empty">Hozircha bo‘sh. Birinchisini qo‘shing.</p>}
      {slug === "banners" && rows.length > 0 && (
        <div className="card table"><h3 className="h3">📊 Statistika (haqiqiy hisob)</h3><table><thead><tr><th>Baner</th><th>Joy</th><th>Ko‘rishlar</th><th>Bosishlar</th><th>CTR</th></tr></thead>
          <tbody>{rows.map((r) => { const v = Number(r.views ?? 0), c = Number(r.clicks ?? 0); return <tr key={r.id}><td>{String(r.title)}</td><td>{String(r.placement)}</td><td>{v}</td><td>{c}</td><td>{v ? ((c / v) * 100).toFixed(1) + "%" : "—"}</td></tr>; })}</tbody></table></div>
      )}
    </div>
  );
}

import { AdBanner } from "@/components/layout/ad-banner";
import type { Metadata } from "next";
import Link from "next/link";
import { ProjectCard, type Project } from "@/components/sections/cards";
import { showcase } from "@/config/site";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Loyihalar" };
type Params = { q?: string; category?: string; sort?: string; page?: string };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const q = (sp.q ?? "").replace(/[,()*%\\:"]/g, " ").trim().slice(0, 60);
  const categories = await list<{ id: string; name: string }>("project_categories?select=id,name&order=sort_order");
  const category = categories.find((c) => c.id === sp.category)?.id;
  const sort = sp.sort === "title" ? "title.asc" : sp.sort === "old" ? "published_at.asc" : "published_at.desc";
  const filter = `status=neq.draft&published_at=lte.${nowMinute()}${category ? `&category_id=eq.${category}` : ""}${q ? `&or=${encodeURIComponent(`(title.ilike.*${q}*,summary.ilike.*${q}*)`)}` : ""}`;
  let rows = await list<Project>(`projects?select=*,project_categories(name)&${filter}&order=${sort}&limit=10&offset=${(page - 1) * 9}`);
  if (!rows.length && !q && !category && page === 1) rows = showcase;
  const href = (p: number) => `/projects?${new URLSearchParams({ q, category: category ?? "", sort: sp.sort ?? "", page: String(p) })}`;
  return (
    <section className="section">
      <h1 className="h1 head">Loyihalar</h1>
      <AdBanner placement="inline" />
      <form className="row" style={{ marginBottom: 24 }}>
        <input className="input" style={{ maxWidth: 280 }} name="q" defaultValue={q} placeholder="Qidirish..." aria-label="Qidirish" />
        <select className="input" style={{ maxWidth: 220 }} name="category" defaultValue={category ?? ""} aria-label="Kategoriya"><option value="">Barcha kategoriyalar</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input" style={{ maxWidth: 180 }} name="sort" defaultValue={sp.sort ?? ""} aria-label="Saralash"><option value="">Avval yangilari</option><option value="old">Avval eskilari</option><option value="title">Nomi bo‘yicha</option></select>
        <button className="btn primary">Qo‘llash</button>
      </form>
      {rows.length ? <div className="grid">{rows.slice(0, 9).map((p) => <ProjectCard key={p.id} p={p} />)}</div> : <p className="empty">Loyiha topilmadi.</p>}
      <div className="row between" style={{ marginTop: 24 }}>
        {page > 1 ? <Link className="btn sm" href={href(page - 1)}>← Oldingi</Link> : <span />}
        {rows.length > 9 && <Link className="btn sm" href={href(page + 1)}>Keyingi →</Link>}
      </div>
    </section>
  );
}

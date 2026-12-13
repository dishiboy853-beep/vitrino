import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { OrderBanner, type Project } from "@/components/sections/cards";
import { showcase } from "@/config/site";
import { CustomerLogin } from "@/components/forms/customer-login";
import { FavButton } from "@/components/media/fav-button";
import { getCustomer } from "@/lib/customer";
import { favoriteIds } from "@/lib/favorites";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";

type Full = Project & { description: string; demo_url: string | null; github_url: string | null; video_url: string | null; seo_title: string | null; seo_description: string | null };
type Props = { params: Promise<{ slug: string }> };
const get = cache(async (slug: string) => (await list<Full>(`projects?select=*,project_categories(name)&slug=eq.${encodeURIComponent(slug)}&status=neq.draft&published_at=lte.${nowMinute()}`))[0] ?? (showcase.find((p) => p.slug === slug) as Full | undefined));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await get((await params).slug);
  return p ? { title: p.seo_title ?? p.title, description: p.seo_description ?? p.summary, alternates: { canonical: `/projects/${p.slug}` } } : {};
}

export default async function ProjectPage({ params }: Props) {
  const p = (await get((await params).slug)) ?? notFound();
  const c = await getCustomer();
  const open = Boolean(c && !c.blocked);
  const isDb = /^[0-9a-f-]{36}$/i.test(String(p.id ?? ""));
  const saved = open && isDb ? (await favoriteIds("project")).includes(p.id) : false;
  return (
    <article className="section stack">
      {p.project_categories && <span className="badge" style={{ alignSelf: "start" }}>{p.project_categories.name}</span>}
      <h1 className="h1">{p.title}</h1>
      <p className="muted">{p.summary}</p>
      {p.cover_url && <img src={p.cover_url} alt={p.title} style={{ borderRadius: 20, width: "100%" }} />}
      {open ? (
        <>
          {isDb && <FavButton kind="project" id={p.id} initial={saved} />}
          <p className="prose">{p.description}</p>
          <div className="row">{p.technologies.map((t) => <span key={t} className="chip">{t}</span>)}</div>
          <div className="row">
            {p.demo_url && <a className="btn primary" href={p.demo_url} target="_blank" rel="noopener noreferrer">Demo</a>}
            {p.github_url && <a className="btn" href={p.github_url} target="_blank" rel="noopener noreferrer">GitHub</a>}
            {p.video_url && <a className="btn" href={p.video_url} target="_blank" rel="noopener noreferrer">Video</a>}
          </div>
        </>
      ) : (
        <CustomerLogin next={`/projects/${p.slug}`} title="Loyiha tafsilotlarini ko‘rish uchun kiring" />
      )}
      <OrderBanner />
    </article>
  );
}

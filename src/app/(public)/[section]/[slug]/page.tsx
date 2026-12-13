import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";
import { sections, type Post } from "../sections";

type Props = { params: Promise<{ section: string; slug: string }> };
const get = cache(async (section: string, slug: string) => Object.hasOwn(sections, section)
  ? (await list<Post>(`${sections[section].table}?select=*&slug=eq.${encodeURIComponent(slug)}&status=neq.draft&published_at=lte.${nowMinute()}`))[0]
  : undefined);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section, slug } = await params;
  const p = await get(section, slug);
  return p ? { title: p.title, description: p.excerpt, alternates: { canonical: `/${section}/${slug}` } } : {};
}

export default async function PostPage({ params }: Props) {
  const { section, slug } = await params;
  const p = (await get(section, slug)) ?? notFound();
  return (
    <article className="section stack" style={{ maxWidth: 800, marginInline: "auto" }}>
      <h1 className="h1">{p.title}</h1>
      <time className="muted small">{p.published_at.slice(0, 10)}</time>
      {p.cover_url && <img src={p.cover_url} alt="" style={{ borderRadius: 20 }} />}
      <p className="prose">{p.body}</p>
    </article>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";
import { sections, type Post } from "./sections";

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!Object.hasOwn(sections, section)) notFound();
  const posts = await list<Post>(`${sections[section].table}?select=*&status=neq.draft&published_at=lte.${nowMinute()}&order=published_at.desc&limit=60`);
  return (
    <section className="section stack">
      <h1 className="h1">{sections[section].title}</h1>
      {posts.length ? (
        <div className="grid">{posts.map((p) => (
          <Link key={p.id} href={`/${section}/${p.slug}`} className="card hover stack">
            {p.cover_url && <div className="art"><img src={p.cover_url} alt="" loading="lazy" /></div>}
            <h2 className="h3">{p.title}</h2><p className="muted small">{p.excerpt}</p>
          </Link>
        ))}</div>
      ) : <p className="empty">Hozircha maqola yo‘q.</p>}
    </section>
  );
}

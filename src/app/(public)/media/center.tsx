import Link from "next/link";
import { MediaGallery, type Media } from "@/components/media/media-gallery";
import { list } from "@/lib/supabase";

export async function MediaCenter({ kind }: { kind?: string }) {
  const items = await list<Media>(`media_items?select=*&status=neq.draft&published_at=lte.${new Date().toISOString()}&order=published_at.desc&limit=200`);
  return (
    <section className="section">
      <div className="head">
        <div><span className="link small">VITRINO MEDIA</span><h1 className="h1">Ko‘ring, <span className="grad">ilhomlaning.</span></h1></div>
        <nav className="row">{[["/blog", "Blog"], ["/news", "Yangiliklar"], ["/guides", "Qo‘llanmalar"]].map(([h, t]) => <Link key={h} href={h} className="chip">{t}</Link>)}</nav>
      </div>
      <MediaGallery items={items} initialKind={kind} />
    </section>
  );
}

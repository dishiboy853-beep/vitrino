import Link from "next/link";
import { MediaGallery, type Media } from "@/components/media/media-gallery";
import { gateMedia } from "@/lib/media-gate";
import { favoriteIds } from "@/lib/favorites";
import { nowMinute } from "@/lib/time";
import { list } from "@/lib/supabase";

export async function MediaCenter({ kind }: { kind?: string }) {
  const raw = await list<Media>(`media_items?select=*&status=neq.draft&published_at=lte.${nowMinute()}&order=published_at.desc&limit=200`, { revalidate: 30 });
  const { items, open } = await gateMedia(raw);
  const favs = open ? await favoriteIds("media") : [];
  return (
    <section className="section">
      <div className="head">
        <div><span className="link small">VITRINO MEDIA</span><h1 className="h1">Ko‘ring, <span className="grad">ilhomlaning.</span></h1></div>
        <nav className="row">{[["/blog", "Blog"], ["/news", "Yangiliklar"], ["/guides", "Qo‘llanmalar"]].map(([h, t]) => <Link key={h} href={h} className="chip">{t}</Link>)}</nav>
      </div>
      {!open && <p className="toast">🔒 Videolar va galereyalarni ko‘rish uchun <a className="link" href="/auth/start?provider=google&next=/media">Google bilan kiring</a>.</p>}
      <MediaGallery items={items} initialKind={kind} favs={favs} />
    </section>
  );
}

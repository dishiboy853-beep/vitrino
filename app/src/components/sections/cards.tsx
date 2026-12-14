import Link from "next/link";
import { Art } from "../ui/art";
import { Icon, type IconName } from "../ui/icons";

export type Project = { id: string; slug: string; title: string; summary: string; cover_url: string | null; technologies: string[]; project_categories?: { name: string } | null };
export type Service = { id: string; slug: string; title: string; summary: string; price_from: number | null; currency: string; duration_text: string | null };

export function serviceIcon(slug: string): IconName {
  if (/android|ios/.test(slug)) return "phone";
  if (/telegram/.test(slug)) return "send";
  if (/^ai-|avtomat/.test(slug)) return "ai";
  if (/veb|internet|seo|hosting|api/.test(slug)) return "globe";
  if (/video|motion/.test(slug)) return "play";
  return "grid";
}

export const price = (s: Service) => s.price_from === null ? "Narx kelishiladi" : `${new Intl.NumberFormat("ru-RU").format(s.price_from)} ${s.currency} dan`;

export function ProjectCard({ p }: { p: Project }) {
  const category = p.project_categories?.name ?? "Loyiha";
  return (
    <Link href={`/projects/${p.slug}`} className="card hover work reveal">
      <div className="work-text">
        <span className="tag"><Icon name={/mobil/i.test(category) ? "phone" : /bot/i.test(category) ? "send" : "globe"} size={14} />{category}</span>
        <h3>{p.title}</h3>
        <p className="muted small">{p.summary}</p>
        <span className="small go">Ko‘rish <Icon name="arrow" size={15} /></span>
      </div>
      <div className="work-art">{p.cover_url ? <img src={p.cover_url} alt="" loading="lazy" /> : <Art kind={category} label={p.title} />}</div>
    </Link>
  );
}

export function ProjectTile({ p }: { p: Project }) {
  const category = p.project_categories?.name ?? "Loyiha";
  return (
    <Link href={`/projects/${p.slug}`} className="tile-project reveal" aria-label={p.title}>
      <div className="tp-art">{p.cover_url ? <img src={p.cover_url} alt="" loading="lazy" /> : <Art kind={category} label={p.title} />}</div>
      <div className="tp-info"><b>{p.title}</b><small>{category}</small></div>
      <span className="tp-go" aria-hidden="true"><Icon name="arrow" size={16} /></span>
    </Link>
  );
}

export function ServiceCard({ s }: { s: Service }) {
  return (
    <Link href={`/services/${s.slug}`} className="card hover stack reveal">
      <span className="icon-box"><Icon name={serviceIcon(s.slug)} size={24} /></span>
      <h3 className="h3">{s.title}</h3>
      {s.summary && <p className="muted small">{s.summary}</p>}
      <span className="small muted">{price(s)}{s.duration_text ? ` · ${s.duration_text}` : ""}</span>
    </Link>
  );
}

export function OrderBanner() {
  return (
    <div className="banner reveal">
      <div className="row" style={{ gap: 24 }}><span className="cube" aria-hidden="true"><Art kind="cube" label="cta" /></span><div><h2 className="h2">Endi o‘z loyihangizni<br />boshlash vaqti!</h2><p className="muted small">Biz bilan bog‘laning va g‘oyangizni amalga oshiring.</p></div></div>
      <Link href="/order" className="btn primary">Buyurtma berish <Icon name="arrow" size={16} /></Link>
    </div>
  );
}

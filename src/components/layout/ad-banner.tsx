import { getAds } from "@/lib/ads";
import { AdViews } from "./ad-views";

// placement: top = matnli chiziq; boshqalari rasmli baner. Reklama bo'lmasa hech narsa chiqmaydi.
export async function AdBanner({ placement }: { placement: "top" | "home" | "inline" | "footer" }) {
  const ads = await getAds(placement, placement === "top" ? 1 : 2);
  if (!ads.length) return null;
  return (
    <>
      <AdViews ids={ads.map((a) => a.id)} />
      {ads.map((a) => {
        const href = a.link_url ? `/go/${a.id}` : undefined;
        if (placement === "top") {
          const t = a.text || a.title;
          return href ? <a key={a.id} className="announce ad-top" href={href} rel="sponsored noopener" target="_blank">{t} →</a> : <div key={a.id} className="announce ad-top">{t}</div>;
        }
        const body = (
          <>
            {a.image_url && <img src={a.image_url} alt={a.title} loading="lazy" />}
            {a.text && <span className="ad-text">{a.text}</span>}
          </>
        );
        return (
          <aside key={a.id} className={`ad ad-${placement}`} aria-label="Reklama">
            <small className="ad-tag">Reklama</small>
            {href ? <a href={href} rel="sponsored noopener" target="_blank">{body}</a> : body}
          </aside>
        );
      })}
    </>
  );
}

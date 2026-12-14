"use client";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../ui/icons";
import { FavButton } from "./fav-button";

export type Media = {
  id: string; slug: string; kind: "video" | "gallery" | "announcement"; title: string; description: string;
  file_url: string | null; youtube_id: string | null; thumbnail_url: string | null; gallery_urls: string[];
  tags: string[]; category: string | null; published_at: string; locked?: boolean;
};

const kinds = [["all", "Hammasi"], ["video", "Videolar"], ["gallery", "Galereyalar"], ["announcement", "E’lonlar"]];
const label = { video: "Video", gallery: "Galereya", announcement: "E’lon" };
const cover = (m: Media) => m.thumbnail_url ?? (m.youtube_id ? `https://i.ytimg.com/vi/${m.youtube_id}/hqdefault.jpg` : (m.gallery_urls[0] ?? null));
const date = (s: string) => s.slice(0, 10).split("-").reverse().join(".");

function Cover({ item }: { item: Media }) {
  const src = cover(item);
  return (
    <div className="art">
      {src ? <img src={src} alt="" loading="lazy" /> : <Icon name={item.kind === "video" ? "play" : "image"} size={46} />}
      {item.kind === "video" && <span className="play"><Icon name="play" /></span>}
      {item.locked && <span className="lockmark" aria-hidden="true">🔒</span>}
    </div>
  );
}

export function MediaGallery({ items, initialKind = "all", favs = [], loginNext = "/media" }: { items: Media[]; initialKind?: string; favs?: string[]; loginNext?: string }) {
  const [kind, setKind] = useState(initialKind);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [open, setOpen] = useState<Media | null>(null);
  const [slide, setSlide] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  const q = query.trim().toLowerCase();
  const shown = items.filter((m) => (kind === "all" || m.kind === kind) && (!tag || m.tags.includes(tag)) &&
    (!q || `${m.title} ${m.description} ${m.tags.join(" ")}`.toLowerCase().includes(q)));
  const tags = [...new Set(items.flatMap((m) => m.tags))].slice(0, 12);
  const featured = kind === "all" && !q && !tag ? shown.find((m) => m.kind === "video") : undefined;
  const slides = open?.gallery_urls ?? [];

  function show(item: Media) {
    setOpen(item); setSlide(0);
    history.replaceState(null, "", `?item=${item.slug}`);
  }
  function close() {
    setOpen(null);
    history.replaceState(null, "", location.pathname);
  }
  // Ulashilgan havola (?item=slug) to'g'ridan-to'g'ri ochiladi.
  useEffect(() => {
    const slug = new URLSearchParams(location.search).get("item");
    const found = items.find((m) => m.slug === slug);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (found) setOpen(found);
  }, [items]);
  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) d.showModal();
    if (!open && d?.open) d.close();
  }, [open]);

  const move = (step: number) => setSlide((i) => (i + step + slides.length) % slides.length);

  return (
    <div>
      <div className="row between" style={{ marginBottom: 20 }}>
        <div className="row" role="group" aria-label="Kontent turi">
          {kinds.map(([value, text]) => (
            <button key={value} type="button" className={kind === value ? "chip on" : "chip"} aria-pressed={kind === value} onClick={() => setKind(value)}>{text}</button>
          ))}
        </div>
        <input className="input" style={{ maxWidth: 280 }} type="search" placeholder="Qidirish..." aria-label="Media qidirish" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {tags.length > 0 && (
        <div className="row" style={{ marginBottom: 24 }}>
          {tags.map((t) => <button key={t} type="button" className={tag === t ? "chip on" : "chip"} onClick={() => setTag(tag === t ? "" : t)}>#{t}</button>)}
        </div>
      )}

      {featured && (
        <button type="button" className="tile card hover featured" onClick={() => show(featured)}>
          <Cover item={featured} />
          <div className="stack">
            <span className="chip" style={{ alignSelf: "start" }}><span className="dot" />So‘nggi video</span>
            <h2 className="h2">{featured.title}</h2>
            <p className="muted">{featured.description.slice(0, 180)}</p>
            <span className="link">Tomosha qilish <Icon name="arrow" size={16} /></span>
          </div>
        </button>
      )}

      {shown.length === 0 ? (
        <p className="empty">{items.length === 0 ? "Hozircha media joylanmagan." : "Hech narsa topilmadi."}</p>
      ) : (
        <div className="grid">
          {shown.filter((m) => m.id !== featured?.id).map((m) => (
            <button key={m.id} type="button" className="tile card hover stack" style={{ padding: 14 }} onClick={() => show(m)}>
              <Cover item={m} />
              <span className="row between small muted"><span className="badge">{label[m.kind]}</span>{date(m.published_at)}</span>
              <span className="h3">{m.title}</span>
            </button>
          ))}
        </div>
      )}

      <dialog ref={dialog} className="viewer" onClose={close} aria-label={open?.title}
        onClick={(e) => { if (e.target === e.currentTarget) close(); }}
        onKeyDown={(e) => { if (slides.length > 1 && e.key === "ArrowRight") move(1); if (slides.length > 1 && e.key === "ArrowLeft") move(-1); }}>
        {open && (
          <div className="stack">
            <div className="row between"><span className="badge">{label[open.kind]}</span><button type="button" className="btn sm" onClick={close}>Yopish ✕</button></div>
            {open.locked && (
              <div className="lock stack">
                <div className="screen">{cover(open) && <img src={cover(open)!} alt="" />}<span className="lockmark" aria-hidden="true">🔒</span></div>
                <b>Bu kontentni ko‘rish uchun hisobingizga kiring</b>
                <p className="muted small">Google hisobingiz bilan bir bosishda kirasiz. Parol shart emas.</p>
                <a className="btn primary" href={`/auth/start?provider=google&next=${encodeURIComponent(loginNext)}`}>Google bilan kirish</a>
              </div>
            )}
            {!open.locked && open.kind === "video" && open.youtube_id && (
              <div className="screen"><iframe src={`https://www.youtube-nocookie.com/embed/${open.youtube_id}?autoplay=1&rel=0`} title={open.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen /></div>
            )}
            {!open.locked && open.kind === "video" && !open.youtube_id && open.file_url && (
              <div className="screen"><video src={open.file_url} poster={open.thumbnail_url ?? undefined} controls autoPlay playsInline /></div>
            )}
            {!open.locked && open.kind !== "video" && slides.length > 0 && (
              <>
                <div className="screen"><img src={slides[slide]} alt={`${open.title} — ${slide + 1}`} /></div>
                {slides.length > 1 && (
                  <div className="row between">
                    <button type="button" className="btn sm" onClick={() => move(-1)}>← Oldingi</button>
                    <span className="muted small">{slide + 1} / {slides.length}</span>
                    <button type="button" className="btn sm" onClick={() => move(1)}>Keyingi →</button>
                  </div>
                )}
              </>
            )}
            {!open.locked && open.kind !== "video" && slides.length === 0 && open.thumbnail_url && <div className="screen"><img src={open.thumbnail_url} alt="" /></div>}
            <div className="row between"><h2 className="h2">{open.title}</h2>{!open.locked && <FavButton kind="media" id={open.id} initial={favs.includes(open.id)} />}</div>
            <p className="prose muted">{open.description}</p>
          </div>
        )}
      </dialog>
    </div>
  );
}

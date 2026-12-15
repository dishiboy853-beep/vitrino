import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { UUID, getConfig, isLive, type BfBot, type BfItem } from "@/lib/bf";
import { list } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mini App", robots: { index: false, follow: false } };

// Telegram Mini App: mijoz botining katalogi. Faqat faol (sinov/to'langan) miniapp botlar uchun ochiladi.
export default async function MiniApp({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return notFound();
  const [bot] = await list<Pick<BfBot, "id" | "name" | "kind" | "status" | "trial_ends_at" | "paid_until" | "deleted_at" | "running">>(`bf_bots?select=id,name,kind,status,trial_ends_at,paid_until,deleted_at,running&id=eq.${id}`, { service: true });
  if (!bot || bot.kind !== "miniapp" || !bot.running || !isLive(bot)) return notFound();
  const [cfg, items] = await Promise.all([getConfig(id), list<BfItem>(`bf_items?select=*&bot_id=eq.${id}&kind=eq.item&order=sort.asc,created_at.asc&limit=60`, { service: true })]);
  return (
    <main className="tgapp">
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" />
      <Script id="tg-init" strategy="afterInteractive">{`try{var w=window.Telegram&&window.Telegram.WebApp;if(w){w.ready();w.expand();}}catch(e){}`}</Script>
      <style>{`.tgapp{max-width:560px;margin:0 auto;padding:20px 16px 40px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#f3eeff;min-height:100dvh;background:radial-gradient(ellipse at 50% 0,#2a1466,#0a0614 70%)}
.tgapp h1{font-size:1.5rem;margin:6px 0}.tgapp p{color:#cfc3ee;line-height:1.5}.tgapp .it{display:flex;gap:12px;padding:14px;margin-top:12px;border-radius:16px;background:rgb(255 255 255/.06);border:1px solid rgb(170 140 255/.25)}
.tgapp .it img{width:72px;height:72px;border-radius:12px;object-fit:cover;flex:none}.tgapp .pr{font-weight:800;color:#c4a0ff}.tgapp a.c{display:block;margin-top:18px;padding:14px;text-align:center;border-radius:14px;background:#7c4dff;color:#fff;font-weight:700;text-decoration:none}`}</style>
      <h1>{cfg.app_title || bot.name}</h1>
      {cfg.app_about && <p>{cfg.app_about}</p>}
      {items.length === 0 && <p>Hozircha katalog bo‘sh.</p>}
      {items.map((x) => (
        <div key={x.id} className="it">
          {x.url && /^https:\/\//.test(x.url) && <img src={x.url} alt="" loading="lazy" referrerPolicy="no-referrer" />}
          <div><b>{x.title}</b>{x.price && <div className="pr">{x.price}</div>}{x.body && <p style={{ margin: "4px 0 0", fontSize: ".9rem" }}>{x.body}</p>}</div>
        </div>))}
      {cfg.app_contact && /^https:\/\//.test(cfg.app_contact) && <a className="c" href={cfg.app_contact} target="_blank" rel="noreferrer">Bog‘lanish</a>}
      <p style={{ textAlign: "center", marginTop: 28, fontSize: ".75rem", opacity: .6 }}><a href="https://vitrino-nine.vercel.app" target="_blank" rel="noreferrer" style={{ color: "inherit" }}>⚡ VITRINO.UZ</a> orqali yaratilgan</p>
    </main>
  );
}

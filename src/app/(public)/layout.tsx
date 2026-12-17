import { AdBanner } from "@/components/layout/ad-banner";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Motion } from "@/components/layout/motion";
import { MusicPlayer } from "@/components/layout/music-player";
import { getMusic } from "@/lib/music";
import { Tracker } from "@/components/layout/tracker";
import { Logo } from "@/components/ui/logo";
import { getAdmin } from "@/lib/auth";
import { getFlags } from "@/lib/flags";
import { isConfigured, list, sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const names: Record<string, string> = { telegram_channel: "Telegram kanal", telegram_bot: "Telegram bot", youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", github: "GitHub", linkedin: "LinkedIn", facebook: "Facebook", x: "X" };

async function getVisits(): Promise<{ views: number; visitors: number } | null> {
  if (!isConfigured()) return null;
  try {
    const r = await sb("/rest/v1/rpc/visit_stats", { method: "POST", body: "{}" });
    if (!r.ok) return null;
    const [x] = (await r.json()) as { views: number | string; visitors: number | string }[];
    return x ? { views: Number(x.views), visitors: Number(x.visitors) } : null;
  } catch { return null; }
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [flags, music, visits, socials] = await Promise.all([getFlags(), getMusic(), getVisits(), list<{ id: string; platform: string; url: string }>("social_links?select=id,platform,url&is_visible=eq.true&order=sort_order", { revalidate: 60 })]);
  const admin = flags.maintenance ? await getAdmin() : null;
  if (flags.maintenance && !admin) return (
    <main className="maint"><Logo /><h1 className="h1">Texnik ishlar <span className="grad">olib borilmoqda</span></h1><p className="muted">Sayt yangilanmoqda. Tez orada qaytamiz — rahmat sabringiz uchun!</p></main>
  );
  return (
    <>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <Motion />
      {flags.maintenance && <div className="announce warn">⚠️ Texnik ishlar rejimi yoqilgan — mehmonlar sayt o‘rniga ogohlantirish ko‘radi (siz adminsiz).</div>}
      {flags.announcement && (flags.announcement_url ? <a className="announce" href={flags.announcement_url}>{flags.announcement} →</a> : <div className="announce">{flags.announcement}</div>)}
      <AdBanner placement="top" />
      <Header />
      <main className="wrap">{children}</main>
      <div className="wrap"><AdBanner placement="footer" /></div>
      <footer className="footer">
        <div className="giant" aria-hidden="true">VITRINO</div>
        <div className="wrap stack">
          <div className="row between"><Logo />
            <div className="row">{socials.map((s) => <a key={s.id} className="chip" href={s.url} target="_blank" rel="noopener noreferrer">{names[s.platform]}</a>)}</div>
          </div>
          <nav className="row small muted">
            {[["/media", "Media"], ["/blog", "Blog"], ["/news", "Yangiliklar"], ["/guides", "Qo‘llanmalar"], ["/order/track", "Buyurtmani tekshirish"], ["/privacy", "Maxfiylik"], ["/terms", "Shartlar"]].map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}
          </nav>
          <p className="small muted">© {new Date().getFullYear()} VITRINO — Digital Studio</p>
          {visits && <p className="small muted" title="Haqiqiy hisob: bazadagi hodisalar">👁 Tashrif buyuruvchilar: <b>{visits.visitors.toLocaleString("en-US")}</b> · Sahifa ko‘rishlar: <b>{visits.views.toLocaleString("en-US")}</b></p>}
        </div>
      </footer>
      {music.enabled && <MusicPlayer m={music} />}
      <MobileNav />
      <Tracker />
    </>
  );
}

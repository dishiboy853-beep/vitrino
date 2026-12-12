import Link from "next/link";
import { Header } from "@/components/layout/header";
import { MobileNav } from "@/components/layout/mobile-nav";
import { Motion } from "@/components/layout/motion";
import { Tracker } from "@/components/layout/tracker";
import { Logo } from "@/components/ui/logo";
import { list } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const names: Record<string, string> = { telegram_channel: "Telegram kanal", telegram_bot: "Telegram bot", youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok", github: "GitHub", linkedin: "LinkedIn", facebook: "Facebook", x: "X" };

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const socials = await list<{ id: string; platform: string; url: string }>("social_links?select=id,platform,url&is_visible=eq.true&order=sort_order");
  return (
    <>
      <div className="aurora" aria-hidden="true"><i /><i /><i /></div>
      <Motion />
      <Header />
      <main className="wrap">{children}</main>
      <footer className="footer">
        <div className="wrap stack">
          <div className="row between"><Logo />
            <div className="row">{socials.map((s) => <a key={s.id} className="chip" href={s.url} target="_blank" rel="noopener noreferrer">{names[s.platform]}</a>)}</div>
          </div>
          <nav className="row small muted">
            {[["/media", "Media"], ["/blog", "Blog"], ["/news", "Yangiliklar"], ["/guides", "Qo‘llanmalar"], ["/order/track", "Buyurtmani tekshirish"], ["/privacy", "Maxfiylik"], ["/terms", "Shartlar"]].map(([h, t]) => <Link key={h} href={h}>{t}</Link>)}
          </nav>
          <p className="small muted">© {new Date().getFullYear()} VITRINO — Digital Studio</p>
        </div>
      </footer>
      <MobileNav />
      <Tracker />
    </>
  );
}

import Link from "next/link";
import { Sidebar } from "@/components/admin/sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Icon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { requireAdmin } from "@/lib/auth";
import { count } from "@/lib/supabase";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const newOrders = await count("orders?select=id&status=eq.NEW", { token: admin.token });
  const name = admin.email.split("@")[0];
  return (
    <div className="shell">
      <Sidebar newOrders={newOrders} />
      <main className="main">
        <div className="row between">
          <form action="/admin/orders" className="search"><Icon name="search" size={18} /><input name="q" placeholder="Qidiruv... (buyurtma, mijoz, telefon)" aria-label="Buyurtmalarni qidirish" /></form>
          <div className="row">
            <ThemeToggle />
            <Link href="/admin/orders?status=NEW" className="round bell" aria-label={`Yangi buyurtmalar: ${newOrders}`}><Icon name="bell" />{newOrders > 0 && <span className="count">{newOrders}</span>}</Link>
            <Link href="/admin/security" className="profile"><span className="avatar">{name[0]?.toUpperCase()}</span><span><b>{name}</b><br /><span className="muted">Administrator</span></span></Link>
          </div>
        </div>
        {children}
        <footer className="card admin-foot">
          <Logo /><span className="muted small">© {new Date().getFullYear()} VITRINO. Barcha huquqlar himoyalangan.</span>
          <Link href="/privacy" className="small muted">Maxfiylik siyosati</Link><Link href="/terms" className="small muted">Foydalanish shartlari</Link>
          <Link href="/" target="_blank" className="btn sm primary">Saytni ko‘rish ↗</Link>
        </footer>
      </main>
    </div>
  );
}

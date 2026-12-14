"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/features/auth/actions";
import { Icon, type IconName } from "../ui/icons";
import { Logo } from "../ui/logo";

const links: [string, string, IconName][] = [
  ["/admin", "Boshqaruv", "home"], ["/admin/projects", "Loyihalar", "folder"], ["/admin/media", "Media markazi", "image"], ["/admin/services", "Xizmatlar", "grid"],
  ["/admin/orders", "Buyurtmalar", "cart"], ["/admin/board", "Doska", "grid"], ["/admin/bots", "Telegram botlar", "send"], ["/admin/factory", "BOT FACTORY", "ai"], ["/admin/tasks", "Vazifalar", "doc"], ["/admin/finance", "Moliya", "chart"], ["/admin/notifications", "Bildirishnomalar", "bell"], ["/admin/audit", "Audit jurnali", "shield"], ["/admin/site-mode", "Sayt rejimi", "gear"], ["/admin/health", "Tizim tekshiruvi", "bolt"], ["/admin/clients", "Mijozlar", "users"], ["/admin/users", "Foydalanuvchilar", "shield"], ["/admin/blog", "Blog", "doc"], ["/admin/news", "Yangiliklar", "doc"], ["/admin/guides", "Qo‘llanmalar", "doc"],
  ["/admin/reviews", "Sharhlar", "star"], ["/admin/socials", "Ijtimoiy tarmoqlar", "send"], ["/admin/design", "Sayt dizayni va SEO", "gear"], ["/admin/analytics", "Analitika", "chart"],
  ["/admin/music", "Sayt musiqasi", "play"], ["/admin/security", "Xavfsizlik", "shield"], ["/admin/backups", "Zaxira nusxalari", "save"],
];

export function Sidebar({ newOrders }: { newOrders: number }) {
  const path = usePathname();
  return (
    <aside className="side">
      <Link href="/admin" className="side-brand"><Logo /><em>Admin Panel</em></Link>
      {links.map(([href, text, icon]) => (
        <Link key={href} href={href} aria-current={(href === "/admin" ? path === href : path.startsWith(href)) ? "page" : undefined}>
          <Icon name={icon} size={18} />{text}
          {href === "/admin/orders" && newOrders > 0 && <span className="count">{newOrders}</span>}
        </Link>
      ))}
      <div className="pro">
        <b>👑 VITRINO Pro</b>
        <span className="muted">Premium boshqaruv tizimi</span>
        <Link href="/admin/design" className="btn sm primary">Saytni sozlash →</Link>
      </div>
      <form action={logout}><button className="btn sm">Chiqish</button></form>
    </aside>
  );
}

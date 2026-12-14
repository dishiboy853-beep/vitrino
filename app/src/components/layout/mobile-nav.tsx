"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "../ui/icons";

const items: [string, string, IconName][] = [["/", "Bosh", "home"], ["/media", "Media", "play"], ["/projects", "Loyihalar", "folder"], ["/order", "Buyurtma", "send"], ["/bot-factory", "Botlar", "send"], ["/account", "Hisob", "users"]];

// Telefonda pastki menyu (ilova kabi)
export function MobileNav() {
  const path = usePathname();
  return (
    <nav className="tabbar" aria-label="Asosiy menyu">
      {items.map(([href, label, icon]) => (
        <Link key={href} href={href} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}><Icon name={icon} size={22} /><span>{label}</span></Link>
      ))}
    </nav>
  );
}

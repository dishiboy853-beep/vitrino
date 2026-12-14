"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "../ui/icons";
import { Logo } from "../ui/logo";
import { ThemeToggle } from "./theme-toggle";

const links = [["/", "Bosh sahifa"], ["/services", "Xizmatlar"], ["/projects", "Loyihalar"], ["/media", "Video"], ["/bot-factory", "BOT FACTORY"], ["/about", "Biz haqimizda"], ["/contact", "Aloqa"]];

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="nav">
      <div className="wrap bar">
        <Link href="/" aria-label="VITRINO bosh sahifa"><Logo /></Link>
        <nav className={open ? "menu open" : "menu"}>
          {links.map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={(href === "/" ? path === "/" : path.startsWith(href)) ? "page" : undefined}>{label}</Link>
          ))}
          {open && <Link href="/order" onClick={() => setOpen(false)}>Buyurtma berish</Link>}
        </nav>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <ThemeToggle />
          <Link href="/account" className="round" aria-label="Hisobim"><Icon name="users" size={18} /></Link>
          <Link href="/order" className="btn primary sm cta"><Icon name="send" size={16} />Buyurtma berish<Icon name="arrow" size={16} /></Link>
          <button type="button" className="round burger" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menyu"><Icon name="menu" /></button>
        </div>
      </div>
    </header>
  );
}

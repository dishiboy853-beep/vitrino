"use client";
import { Icon } from "../ui/icons";

export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  }
  return <button type="button" className="round" onClick={toggle} aria-label="Yorug‘/qorong‘i rejim"><Icon name="moon" /></button>;
}

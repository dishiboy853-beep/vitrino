"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    let first = false;
    try { if (!localStorage.getItem("vt_seen")) { first = true; localStorage.setItem("vt_seen", "1"); } } catch { /* brauzer ruxsat bermasa */ }
    fetch("/api/track", { method: "POST", body: JSON.stringify({ path, referrer: document.referrer, first }), keepalive: true }).catch(() => {});
  }, [path]);
  return null;
}

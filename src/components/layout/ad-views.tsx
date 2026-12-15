"use client";
import { useEffect } from "react";

// Har bir baner sessiyada bir marta sanaladi.
export function AdViews({ ids }: { ids: string[] }) {
  useEffect(() => {
    try {
      const seen = new Set<string>(JSON.parse(sessionStorage.getItem("ad_seen") ?? "[]"));
      const fresh = ids.filter((i) => !seen.has(i));
      if (!fresh.length) return;
      fresh.forEach((i) => seen.add(i));
      sessionStorage.setItem("ad_seen", JSON.stringify([...seen]));
      navigator.sendBeacon?.("/api/ad", new Blob([JSON.stringify({ ids: fresh })], { type: "application/json" }));
    } catch { /* sessionStorage yo'q bo'lsa sanalmaydi */ }
  }, [ids]);
  return null;
}

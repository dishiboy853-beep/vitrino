"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Sahifani o'zi yangilaydi (⌘R shart emas): har N soniyada va oynaga qaytganda.
// Yozilayotgan matn va ochiq oynalar saqlanib qoladi.
export function LiveRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => { if (!document.hidden) router.refresh(); };
    const t = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", tick); };
  }, [router, seconds]);
  return null;
}

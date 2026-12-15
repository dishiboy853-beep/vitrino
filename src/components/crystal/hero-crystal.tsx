"use client";
import { useEffect, useRef, useState } from "react";

// Hero'dagi 3D kristall. Three.js faqat brauzer bo'sh turganda yuklanadi.
// WebGL yo'q, "kamroq harakat" yoqilgan yoki xato bo'lsa — mavjud yengil (SVG/CSS) variant qoladi.
export function HeroCrystal({ children }: { children: React.ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let handle: { destroy(): void } | null = null, cancelled = false;
    const start = () => {
      import("./engine").then(({ mountCrystal }) => {
        if (cancelled) return;
        handle = mountCrystal(el, () => setOn(false));
        if (handle) setOn(true);
      }).catch(() => setOn(false));
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const id = idle ? idle(start, { timeout: 1500 }) : window.setTimeout(start, 400);
    return () => { cancelled = true; handle?.destroy(); if (idle) (window as unknown as { cancelIdleCallback: (n: number) => void }).cancelIdleCallback(id); else clearTimeout(id); };
  }, []);

  return (
    <div className={on ? "hero-art gl-on" : "hero-art"}>
      <div ref={host} className="gl-host" aria-hidden="true" />
      {children}
    </div>
  );
}

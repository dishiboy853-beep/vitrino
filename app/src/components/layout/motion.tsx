"use client";
import { useEffect } from "react";

// Premium harakatlar: scroll reveal, kursor yorug'ligi, 3D og'ish, sanash, scroll chizig'i.
export function Motion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    root.classList.add("js");
    const off: (() => void)[] = [];

    const targets = document.querySelectorAll<HTMLElement>(".card,.work,.head,.band,.glass-row,.tile-project,.banner,.tile-service,.marquee");
    targets.forEach((el, i) => el.style.setProperty("--d", `${(i % 4) * 90}ms`));
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    targets.forEach((el) => { el.setAttribute("data-r", ""); io.observe(el); });
    off.push(() => io.disconnect());

    // Raqamlarni 0 dan sanash
    if (!reduce) document.querySelectorAll<HTMLElement>(".band b").forEach((el) => {
      const m = el.textContent?.match(/^(\d+)(.*)$/);
      if (!m) return;
      const end = Number(m[1]), tail = m[2];
      const seen = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        seen.disconnect();
        const t0 = performance.now();
        const tick = (t: number) => {
          const k = Math.min(1, (t - t0) / 1400);
          el.textContent = `${Math.round(end * (1 - Math.pow(1 - k, 3)))}${tail}`;
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      seen.observe(el);
      off.push(() => seen.disconnect());
    });

    if (fine && !reduce) {
      const move = (e: PointerEvent) => {
        const card = (e.target as HTMLElement).closest<HTMLElement>(".card,.work,.tile-service");
        if (card) {
          const r = card.getBoundingClientRect();
          card.style.setProperty("--mx", `${e.clientX - r.left}px`);
          card.style.setProperty("--my", `${e.clientY - r.top}px`);
        }
        const hero = document.querySelector<HTMLElement>(".hero");
        if (hero) {
          const r = hero.getBoundingClientRect();
          hero.style.setProperty("--rx", `${(((e.clientY - r.top) / r.height) - 0.5) * -10}deg`);
          hero.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width) - 0.5) * 14}deg`);
        }
      };
      addEventListener("pointermove", move, { passive: true });
      off.push(() => removeEventListener("pointermove", move));
    }

    const bar = document.getElementById("progress");
    const scroll = () => {
      const h = root.scrollHeight - innerHeight;
      if (bar) bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
    };
    addEventListener("scroll", scroll, { passive: true });
    off.push(() => removeEventListener("scroll", scroll));
    return () => off.forEach((f) => f());
  }, []);
  return <div id="progress" aria-hidden="true" />;
}

"use client";
import { useEffect, useRef, useState } from "react";
import type { Music } from "@/lib/music";

// Mijozlar uchun suzuvchi musiqa pleyeri. Brauzerlar ovozli avtoplayni taqiqlaydi,
// shuning uchun "auto" rejimda musiqa foydalanuvchining birinchi bosishida yumshoq boshlanadi.
export function MusicPlayer({ m }: { m: Music }) {
  const audio = useRef<HTMLAudioElement>(null);
  const fadeTimer = useRef<number>(0);
  const [on, setOn] = useState(false);
  const [vol, setVol] = useState(m.volume);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState("");

  const store = (k: string, v?: string) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return null; };

  const fadeTo = (target: number, done?: () => void) => {
    const a = audio.current; if (!a) return;
    window.clearInterval(fadeTimer.current);
    if (!m.fade || matchMedia("(prefers-reduced-motion: reduce)").matches) { a.volume = target; done?.(); return; }
    fadeTimer.current = window.setInterval(() => {
      const d = target - a.volume;
      if (Math.abs(d) < 0.03) { a.volume = target; window.clearInterval(fadeTimer.current); done?.(); } else a.volume = Math.min(1, Math.max(0, a.volume + Math.sign(d) * 0.03));
    }, 60);
  };

  const play = async () => {
    const a = audio.current; if (!a) return false;
    try { a.volume = m.fade ? 0 : vol / 100; await a.play(); setOn(true); store("vt_music", "on"); fadeTo(vol / 100); return true; } catch { return false; }
  };
  const pause = () => { fadeTo(0, () => audio.current?.pause()); setOn(false); store("vt_music", "off"); };

  useEffect(() => {
    const saved = Number(store("vt_music_vol")); if (saved >= 0 && saved <= 100 && store("vt_music_vol") !== null) setVol(saved);
    if (m.mode !== "auto" || store("vt_music") === "off") return;
    const start = () => { void play().then((ok) => { if (ok) stop(); }); };
    const stop = () => ["pointerdown", "keydown", "touchend"].forEach((e) => removeEventListener(e, start));
    ["pointerdown", "keydown", "touchend"].forEach((e) => addEventListener(e, start, { once: false, passive: true }));
    return stop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.mode, m.url]);
  useEffect(() => () => window.clearInterval(fadeTimer.current), []);

  const setVolume = (v: number) => { setVol(v); store("vt_music_vol", String(v)); if (audio.current) audio.current.volume = v / 100; };

  return (
    <div className={`music ${m.position}`} data-open={open}>
      <audio ref={audio} src={m.url} loop={m.loop} preload="auto" onError={() => { setErr("Qo‘shiq ochilmadi"); setOn(false); }} />
      <button type="button" className={on ? "music-btn on" : "music-btn"} aria-pressed={on} aria-label={on ? "Musiqani to‘xtatish" : "Musiqani yoqish"} onClick={() => (on ? pause() : void play())}>
        {on ? <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span> : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 16a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
      </button>
      <button type="button" className="music-title" onClick={() => setOpen(!open)} aria-expanded={open}>{err || m.title}</button>
      {open && <input type="range" min={0} max={100} value={vol} onChange={(e) => setVolume(Number(e.target.value))} aria-label="Ovoz balandligi" />}
    </div>
  );
}

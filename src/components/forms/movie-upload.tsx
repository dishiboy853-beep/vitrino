"use client";
import { useRef, useState } from "react";
import { finalizeMovie, prepareUpload } from "@/features/botstudio/actions";

const MAX = 50 * 1024 * 1024;

// Qurilmadagi videoni tanlash → Supabase Storage'ga to'g'ridan-to'g'ri (progress bilan) → server Telegram kanalga joylaydi.
export function MovieUpload({ id }: { id: string }) {
  const [msg, setMsg] = useState(""), [pct, setPct] = useState(0), [busy, setBusy] = useState(false), [good, setGood] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  async function go(e: React.FormEvent) {
    e.preventDefault(); const f = form.current!; const fd = new FormData(f);
    const file = fd.get("file") as File | null; setGood(false);
    if (!file || !file.size) return setMsg("Videoni tanlang.");
    if (file.size > MAX) return setMsg("Fayl 50 MB dan oshmasin. Kattaroq kinoni Telegram orqali botga yuboring (pastdagi ko‘rsatma).");
    const ext = (file.name.split(".").pop() ?? "").toLowerCase();
    setBusy(true); setPct(0); setMsg("Tayyorlanmoqda…");
    try {
      const p = await prepareUpload(id, ext, file.size); if (!p.ok || !p.url || !p.path) { setMsg(p.message); return; }
      await new Promise<void>((res, rej) => {
        const x = new XMLHttpRequest(); x.open("PUT", p.url!);
        x.setRequestHeader("apikey", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? ""); x.setRequestHeader("x-upsert", "false");
        x.upload.onprogress = (ev) => { if (ev.lengthComputable) { setPct(Math.round((ev.loaded / ev.total) * 100)); setMsg(`Yuklanmoqda… ${Math.round((ev.loaded / ev.total) * 100)}%`); } };
        x.onload = () => (x.status >= 200 && x.status < 300 ? res() : rej(new Error("Yuklash rad etildi (" + x.status + ")")));
        x.onerror = () => rej(new Error("Tarmoq xatosi"));
        const body = new FormData(); body.append("cacheControl", "3600"); body.append("", file); x.send(body);
      });
      setMsg("Telegram kanalga joylanmoqda… (katta faylda 1 daqiqagacha)");
      const r = await finalizeMovie(id, p.path, { title: String(fd.get("title") ?? ""), code: String(fd.get("code") ?? ""), body: String(fd.get("body") ?? "") });
      setMsg(r.message); setGood(r.ok);
      if (r.ok) { f.reset(); setTimeout(() => window.location.reload(), 1200); }
    } catch (err) { setMsg("❌ " + (err instanceof Error ? err.message : "Xatolik")); } finally { setBusy(false); }
  }
  return (
    <form ref={form} onSubmit={go} className="stack">
      <b className="small">📤 Qurilmadan video yuklash (50 MB gacha)</b>
      <input className="input" type="file" name="file" accept="video/mp4,video/webm,video/quicktime,video/x-matroska,.mp4,.mov,.webm,.mkv" required />
      <div className="row" style={{ flexWrap: "wrap" }}>
        <input className="input" name="code" placeholder="Kod (bo‘sh = avtomatik)" style={{ maxWidth: 200 }} maxLength={30} />
        <input className="input" name="title" placeholder="Kino nomi" required maxLength={80} style={{ flex: 1, minWidth: 160 }} />
      </div>
      <textarea className="input" name="body" placeholder="Qisqa tavsif (ixtiyoriy)" maxLength={500} />
      {busy && <progress value={pct} max={100} style={{ width: "100%" }} />}
      {msg && <p className={good ? "small" : "small error"} role="status">{msg}</p>}
      <button className="btn primary" style={{ alignSelf: "start" }} disabled={busy}>⬆️ Yuklash va joylash</button>
    </form>
  );
}

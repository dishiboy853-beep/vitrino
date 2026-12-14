"use client";
import { useState } from "react";
import { createUploadUrl } from "@/features/admin/actions";

// Faylni sudrab tashlash yoki tanlash; yuklanish foizi ko'rinadi.
export function Uploader({ name, kind, initial }: { name: string; kind: "image" | "video" | "gallery" | "audio"; initial: string }) {
  const [value, setValue] = useState(initial);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const urls = value.split("\n").filter(Boolean);

  async function upload(files: FileList | null) {
    setError("");
    for (const file of Array.from(files ?? []).slice(0, kind === "gallery" ? 30 : 1)) {
      if (file.size > 50 * 1024 * 1024) { setError(`${file.name}: 50 MB dan katta. Videoni YouTube'ga joylab, havolasini kiriting.`); continue; }
      const guess: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav" };
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      const mime = kind === "audio" ? (guess[ext] ?? (file.type === "audio/mp3" ? "audio/mpeg" : file.type)) : file.type;
      const target = await createUploadUrl(mime);
      if (!target) { setError(`${file.name}: format (${mime || "noma’lum"}) ruxsat etilmagan yoki admin sessiyasi tugagan — qayta kiring. Faqat MP3, M4A, OGG, WAV.`); continue; }
      const ok = await new Promise<boolean>((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", target.upload);
        xhr.setRequestHeader("Content-Type", mime);
        xhr.upload.onprogress = (e) => setProgress(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () => { if (xhr.status >= 300) setError(`${file.name}: server rad etdi (${xhr.status}). 0007 SQL ishga tushganini va hajm 50 MB dan kichikligini tekshiring. ${xhr.responseText.slice(0, 120)}`); resolve(xhr.status < 300); };
        xhr.onerror = () => resolve(false);
        xhr.send(file);
      });
      setProgress(null);
      if (!ok) setError((e) => e || `${file.name}: yuklanmadi.`);
      else setValue((v) => (kind === "gallery" ? [v, target.url].filter(Boolean).join("\n") : target.url));
    }
  }

  return (
    <div className="stack" style={{ gap: 8 }}>
      <input type="hidden" name={name} value={value} />
      <label className={over ? "drop over" : "drop"} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void upload(e.dataTransfer.files); }}>
        {kind === "audio" ? "Qo‘shiqni (MP3/M4A) shu yerga tashlang" : "Faylni shu yerga tashlang yoki bosib tanlang"}
        <input type="file" hidden multiple={kind === "gallery"} accept={kind === "audio" ? "audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/x-m4a" : kind === "video" ? "video/mp4,video/webm" : "image/jpeg,image/png,image/webp,image/avif"} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
      </label>
      {progress !== null && <progress max={100} value={progress}>{progress}%</progress>}
      {error && <span className="error" role="alert">{error}</span>}
      {urls.length > 0 && (
        <div className="thumbs">
          {urls.map((url) => (
            <span key={url} className="stack" style={{ gap: 4 }}>
              {kind === "audio" ? <audio src={url} controls preload="none" /> : kind === "video" ? <video src={url} width={160} controls /> : <img src={url} alt="" />}
              <button type="button" className="btn sm danger" onClick={() => setValue(urls.filter((u) => u !== url).join("\n"))}>Olib tashlash</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

import { Uploader } from "@/components/admin/uploader";
import { SubmitButton } from "@/components/ui/submit-button";
import { saveMusic } from "@/features/admin/extra-actions";
import { requireAdmin } from "@/lib/auth";
import { cleanMusic, type Music } from "@/lib/music";
import { list } from "@/lib/supabase";

export default async function MusicPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { token } = await requireAdmin();
  const [row] = await list<{ value: Partial<Music> }>("site_settings?select=value&key=eq.music&scope=eq.published", { token });
  const m = cleanMusic(row?.value);
  const external = m.url && !m.url.includes("/storage/v1/object/public/media/");
  let probe = "";
  if (m.url.startsWith("https://")) {
    try { const r = await fetch(m.url, { method: "HEAD", cache: "no-store" }); probe = r.ok ? `✅ fayl ochiladi (${r.headers.get("content-type") ?? "?"})` : `❌ fayl ochilmadi (HTTP ${r.status})`; } catch { probe = "❌ havolaga ulanib bo‘lmadi"; }
  }
  const status = !m.url ? "❌ qo‘shiq hali yuklanmagan" : !m.enabled ? "⏸ qo‘shiq bor, lekin “Musiqani yoqish” o‘chiq" : "✅ saytda yoqilgan";
  return (
    <div className="stack page">
      <h1 className="h2">🎵 Sayt musiqasi</h1>
      <p className="muted">Mijozlar saytga kirganda qo‘shiq yangraydi. Brauzerlar ovozli avtoplayni taqiqlaydi, shuning uchun “Avtomatik” rejimda musiqa mijozning <b>birinchi bosishi</b>da yumshoq boshlanadi. Mijoz tugma orqali o‘chirib qo‘ysa, eslab qolinadi.</p>
      {(await searchParams).saved && <p className="toast" role="status">Saqlandi ✅ (sayt 15 soniyada yangilanadi)</p>}
      <div className="card stack"><b>Holat: {status}</b>{probe && <span className="small">{probe}</span>}{m.url && <audio src={m.url} controls preload="none" />}<small className="muted">Saqlagandan keyin sayt 15 soniyada yangilanadi; saytni qayta yuklang va sahifaga bir marta bosing — pastda 🎵 tugmasi chiqadi.</small></div>
      <form action={saveMusic} className="card stack">
        <label className="check"><input type="checkbox" name="enabled" defaultChecked={m.enabled} /><span><b>Musiqani yoqish</b><br /><small className="muted">Qo‘shiq yuklanmagan bo‘lsa yoqilmaydi.</small></span></label>
        <div className="stack"><b>1. Qo‘shiqni yuklang (MP3 / M4A, 50 MB gacha)</b>
          <Uploader name="url" kind="audio" initial={external ? "" : m.url} /></div>
        <label className="field">Yoki tayyor havola (https://… .mp3) — yuklash o‘rniga<input name="link" defaultValue={external ? m.url : ""} placeholder="https://.../qoshiq.mp3" /></label>
        <label className="field">Nomi (pleyerda ko‘rinadi)<input name="title" maxLength={80} defaultValue={m.title} /></label>
        <label className="field">Boshlang‘ich ovoz: <output>{m.volume}</output>%<input type="range" name="volume" min={0} max={100} defaultValue={m.volume} /></label>
        <label className="field">Qachon boshlansin
          <select name="mode" defaultValue={m.mode}><option value="auto">Avtomatik — mijozning birinchi bosishida</option><option value="manual">Faqat mijoz tugmani bossa</option></select></label>
        <label className="field">Pleyer joyi
          <select name="position" defaultValue={m.position}><option value="left">Chap pastda</option><option value="right">O‘ng pastda</option></select></label>
        <label className="check"><input type="checkbox" name="loop" defaultChecked={m.loop} /><span>Takrorlansin (tugagach qaytadan)</span></label>
        <label className="check"><input type="checkbox" name="fade" defaultChecked={m.fade} /><span>Ovoz sekin ko‘tarilsin/pasaysin (yumshoq kirish)</span></label>
        <SubmitButton className="btn primary">Saqlash</SubmitButton>
      </form>
      <p className="small muted">⚠️ Faqat o‘zingizga tegishli yoki litsenziyasi bor qo‘shiqdan foydalaning (mualliflik huquqi). Birinchi marta: <code>supabase/migrations/0007_music.sql</code> ni SQL Editor’da ishga tushiring.</p>
    </div>
  );
}

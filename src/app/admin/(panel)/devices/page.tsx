import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin, ACCESS, REFRESH } from "@/lib/auth";
import { PasskeyAdd } from "@/components/admin/passkey";
import { BioEnroll } from "@/components/admin/bio";
import { revalidatePath } from "next/cache";
import { DEV_COOKIE } from "@/lib/devices";
import { fmtDate } from "@/lib/bf";
import { list, sb } from "@/lib/supabase";

export const dynamic = "force-dynamic";
type Dev = { device_id: string; label: string; ip_hint: string | null; logins: number; first_seen: string; last_seen: string };

async function logoutEverywhere() {
  "use server";
  const a = await requireAdmin();
  await sb("/auth/v1/logout?scope=global", { method: "POST", token: a.token });
  await sb(`/rest/v1/admin_devices?admin_id=eq.${a.id}`, { service: true, method: "DELETE" });
  const jar = await cookies(); jar.delete(ACCESS); jar.delete(REFRESH);
  redirect("/admin/login");
}

async function removePasskey(id: string) {
  "use server";
  const a = await requireAdmin();
  await sb(`/rest/v1/admin_passkeys?id=eq.${encodeURIComponent(id)}&admin_id=eq.${a.id}`, { service: true, method: "DELETE" });
  revalidatePath("/admin/devices");
}

export default async function Devices() {
  const a = await requireAdmin();
  const mine = (await cookies()).get(DEV_COOKIE)?.value;
  const devs = await list<Dev>(`admin_devices?select=*&admin_id=eq.${a.id}&order=last_seen.desc`, { service: true });
  const keys = await list<{ id: string; label: string; created_at: string; last_used: string | null }>(`admin_passkeys?select=id,label,created_at,last_used&admin_id=eq.${a.id}&order=created_at.desc`, { service: true });
  const recent = devs.filter((d) => Date.now() - new Date(d.last_seen).getTime() < 30 * 86400_000).length;
  return (
    <div className="stack page">
      <h1 className="h2">Ulangan qurilmalar</h1>
      <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}><div className="kpi"><b>{devs.length}</b><span>Jami qurilma</span></div><div className="kpi"><b>{recent}</b><span>Oxirgi 30 kunda</span></div></div>
      <p className="muted small">Ro‘yxat qurilma birinchi marta kirgan paytdan boshlab yoziladi (eski kirishlar ko‘rinmaydi). Notanish qurilma ko‘rsangiz, “Hamma qurilmadan chiqish” ni bosing va parolni almashtiring.</p>
      <div className="table"><table><thead><tr><th>Qurilma</th><th>IP (qisman)</th><th>Kirishlar</th><th>Birinchi</th><th>Oxirgi</th></tr></thead><tbody>
        {devs.length === 0 && <tr><td colSpan={5} className="muted">Hali yozuv yo‘q. Keyingi kirishdan boshlab to‘ladi.</td></tr>}
        {devs.map((d) => <tr key={d.device_id}><td><b>{d.label || "Noma’lum"}</b> {d.device_id === mine && <span className="badge">shu qurilma</span>}</td><td>{d.ip_hint ?? "—"}</td><td>{d.logins}</td><td>{fmtDate(d.first_seen)}</td><td>{fmtDate(d.last_seen)}</td></tr>)}
      </tbody></table></div>
      <h2 className="h3">🔐 Face ID / Touch ID (passkey)</h2>
      <div className="card stack">
        <p className="small muted">Telefon yoki Mac’ning o‘zi yuzingiz/barmoq izingizni tekshiradi — rasm hech qayerga yuborilmaydi va saqlanmaydi. Kirish sahifasida «Face ID / Touch ID bilan kirish» tugmasi chiqadi. Parol bilan kirish zaxira sifatida qoladi.</p>
        <b className="small">Ulangan passkey qurilmalar: {keys.length}</b>
        {keys.map((k) => <div key={k.id} className="row between small"><span>{k.label || "Qurilma"} · qo‘shilgan {fmtDate(k.created_at)}{k.last_used ? ` · oxirgi kirish ${fmtDate(k.last_used)}` : ""}</span><form action={removePasskey.bind(null, k.id)}><button className="link">o‘chirish</button></form></div>)}
        <PasskeyAdd />
      </div>

      <h2 className="h3">🛡 Yuz va ovoz bilan qo‘shimcha himoya</h2>
      <div className="card stack">
        <p className="small muted">Yoqsangiz, passkey bilan kirishda tartib: <b>1) yuz (kamera, boshni burish bilan jonlilik)</b> → <b>2) barmoq izi / Face ID</b> → <b>3) 10 soniyalik ovoz</b>. Faqat yuz/ovoz <b>raqamli izi</b> shifrlab saqlanadi — rasm va audio saqlanmaydi. Ovoz tekshiruvi qo‘shimcha qatlam (yuz va passkey asosiy himoya). Parol bilan kirish zaxira sifatida qoladi.</p>
        <BioEnroll />
      </div>

      <form action={logoutEverywhere}><button className="btn danger">Hamma qurilmadan chiqish</button></form>
    </div>
  );
}

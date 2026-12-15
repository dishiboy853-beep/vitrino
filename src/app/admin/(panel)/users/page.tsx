import Link from "next/link";
import { SubmitButton } from "@/components/ui/submit-button";
import { blockUser, unblockAll, unblockUser } from "@/features/customer/admin-actions";
import { requireAdmin } from "@/lib/auth";
import { list, sb } from "@/lib/supabase";

type U = { id: string; email: string | null; created_at: string; last_sign_in_at: string | null; app_metadata?: { provider?: string; providers?: string[] }; user_metadata?: { full_name?: string; name?: string } };
type B = { user_id: string; reason: string | null; until?: string | null };
const social = (u: U) => [u.app_metadata?.provider, ...(u.app_metadata?.providers ?? [])].some((p) => p === "google" || p === "apple");
const FILTERS: [string, string][] = [["all", "Hammasi"], ["active", "Faol"], ["blocked", "Bloklangan"], ["orders", "Buyurtmasi borlar"], ["new", "Yangi (7 kun)"]];

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; f?: string; done?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").toLowerCase().replace(/[^\p{L}\p{N}@._ -]/gu, "").trim().slice(0, 60);
  const f = FILTERS.some(([k]) => k === sp.f) ? sp.f! : "all";
  const { token } = await requireAdmin();
  const res = await sb("/auth/v1/admin/users?per_page=200", { service: true }).catch(() => null);
  const all = res?.ok ? (((await res.json()) as { users: U[] }).users ?? []).filter(social) : [];
  const owned = all.length ? await list<{ user_id: string }>(`orders?select=user_id&user_id=in.(${all.map((u) => u.id).join(",")})`, { service: true }) : [];
  const orderCount = (id: string) => owned.filter((o) => o.user_id === id).length;
  let bl = await list<B>("blocked_users?select=user_id,reason,until", { token }).catch(() => [] as B[]);
  if (!bl.length) bl = await list<B>("blocked_users?select=user_id,reason", { token }).catch(() => [] as B[]);
  const blocked = new Map(bl.map((b) => [b.user_id, b]));
  const isBlocked = (id: string) => { const b = blocked.get(id); return !!b && (!b.until || new Date(b.until) > new Date()); };
  const expired = bl.filter((b) => b.until && new Date(b.until) <= new Date()).length;
  const week = Date.now() - 7 * 86400_000;
  const users = all.filter((u) => {
    if (q && !`${u.email ?? ""} ${u.user_metadata?.full_name ?? u.user_metadata?.name ?? ""}`.toLowerCase().includes(q)) return false;
    if (f === "active") return !isBlocked(u.id);
    if (f === "blocked") return isBlocked(u.id);
    if (f === "orders") return orderCount(u.id) > 0;
    if (f === "new") return new Date(u.created_at).getTime() > week;
    return true;
  });
  const stats: [string, number][] = [["Jami", all.length], ["Faol", all.filter((u) => !isBlocked(u.id)).length], ["Bloklangan", all.filter((u) => isBlocked(u.id)).length], ["Yangi (7 kun)", all.filter((u) => new Date(u.created_at).getTime() > week).length], ["Buyurtma bergan", all.filter((u) => orderCount(u.id) > 0).length]];

  return (
    <div className="stack page">
      <div className="row between"><h1 className="h2">Foydalanuvchilar</h1><a className="btn sm" href="/admin/export-csv?t=users">⬇ CSV yuklab olish</a></div>
      {sp.done && <p className="toast" role="status">Blokdan chiqarildi: {sp.done} ta ✅</p>}
      {sp.deleted && <p className="toast" role="status">Hisob o‘chirildi ✅</p>}
      <div className="kpis">{stats.map(([l, n]) => <div key={l} className="kpi"><b>{n}</b><span>{l}</span></div>)}</div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>{FILTERS.map(([k, label]) => <Link key={k} className={k === f ? "chip active" : "chip"} href={`/admin/users?f=${k}${q ? `&q=${encodeURIComponent(q)}` : ""}`}>{label}</Link>)}</div>
      <form className="row"><input type="hidden" name="f" value={f} /><input className="input" style={{ maxWidth: 280 }} name="q" defaultValue={q} placeholder="Ism yoki email..." aria-label="Qidirish" /><button className="btn sm">Qidirish</button></form>
      {bl.length > 0 && (
        <div className="card row between" style={{ flexWrap: "wrap" }}>
          <span>Blokda: <b>{all.filter((u) => isBlocked(u.id)).length}</b>{expired > 0 && <> · muddati tugagan yozuvlar: <b>{expired}</b></>}</span>
          <span className="row">
            {expired > 0 && <form action={unblockAll}><input type="hidden" name="expired" value="1" /><SubmitButton className="btn sm">Muddati o‘tganlarni tozalash</SubmitButton></form>}
            <form action={unblockAll}><SubmitButton className="btn sm">Hammasini blokdan chiqarish</SubmitButton></form>
          </span>
        </div>
      )}
      {!res?.ok && <p className="error">Ro‘yxat olinmadi. SUPABASE_SERVICE_ROLE_KEY ni tekshiring.</p>}
      {users.length ? (
        <div className="card table"><table><thead><tr><th>Ism / email</th><th>Buyurtma</th><th>Ro‘yxatdan o‘tgan</th><th>Oxirgi kirish</th><th>Holat</th><th></th></tr></thead>
          <tbody>{users.map((u) => {
            const b = blocked.get(u.id), on = isBlocked(u.id);
            return (
              <tr key={u.id}>
                <td><Link href={`/admin/users/${u.id}`}><b>{u.user_metadata?.full_name ?? u.user_metadata?.name ?? "—"}</b></Link><br /><small className="muted">{u.email}</small></td>
                <td>{orderCount(u.id)}</td>
                <td>{u.created_at.slice(0, 10)}</td>
                <td>{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString("uz") : "—"}</td>
                <td>{on ? <span className="error">Bloklangan{b?.until ? ` (${new Date(b.until).toLocaleDateString("uz")} gacha)` : ""}{b?.reason ? `: ${b.reason}` : ""}</span> : "Faol"}</td>
                <td><span className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                  <Link className="btn sm" href={`/admin/users/${u.id}`}>Profil</Link>
                  {on ? <form action={unblockUser.bind(null, u.id)}><SubmitButton className="btn sm">Blokdan chiqarish</SubmitButton></form>
                    : <form action={blockUser.bind(null, u.id)} className="inline"><input name="reason" placeholder="Sabab" maxLength={300} /><select name="days" aria-label="Muddat" defaultValue="7"><option value="1">1 kun</option><option value="7">7 kun</option><option value="30">30 kun</option><option value="forever">Doimiy</option></select><SubmitButton className="btn sm danger">Bloklash</SubmitButton></form>}
                </span></td>
              </tr>
            );
          })}</tbody></table></div>
      ) : <p className="empty">Bu filtr bo‘yicha foydalanuvchi topilmadi.</p>}
    </div>
  );
}

import { SubmitButton } from "@/components/ui/submit-button";
import { blockUser, unblockUser } from "@/features/customer/admin-actions";
import { requireAdmin } from "@/lib/auth";
import { list, sb } from "@/lib/supabase";

type U = { id: string; email: string | null; created_at: string; last_sign_in_at: string | null; app_metadata?: { provider?: string }; user_metadata?: { full_name?: string; name?: string } };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").toLowerCase().replace(/[^\p{L}\p{N}@._ -]/gu, "").trim().slice(0, 60);
  const { token } = await requireAdmin();
  const res = await sb("/auth/v1/admin/users?per_page=200", { service: true }).catch(() => null);
  const users = res?.ok ? (((await res.json()) as { users: U[] }).users ?? []).filter((u) => ["google", "apple"].includes(u.app_metadata?.provider ?? "")).filter((u) => !q || `${u.email ?? ""} ${u.user_metadata?.full_name ?? u.user_metadata?.name ?? ""}`.toLowerCase().includes(q)) : [];
  const owned = users.length ? await list<{ user_id: string }>(`orders?select=user_id&user_id=in.(${users.map((u) => u.id).join(",")})`, { service: true }) : [];
  const orderCount = (id: string) => owned.filter((o) => o.user_id === id).length;
  const blocked = new Map((await list<{ user_id: string; reason: string | null }>("blocked_users?select=user_id,reason", { token })).map((b) => [b.user_id, b.reason ?? ""]));
  return (
    <div className="stack page">
      <h1 className="h2">Foydalanuvchilar</h1>
      <form className="row"><input className="input" style={{ maxWidth: 280 }} name="q" defaultValue={q} placeholder="Ism yoki email..." aria-label="Qidirish" /><button className="btn sm">Qidirish</button></form>
      <p className="muted">Google/Apple orqali kirgan mijozlar. Bloklangan foydalanuvchi buyurtma bera olmaydi va saytga kira olmaydi.</p>
      {!res?.ok && <p className="error">Ro‘yxat olinmadi. SUPABASE_SERVICE_ROLE_KEY ni tekshiring.</p>}
      {users.length ? (
        <div className="card table"><table><thead><tr><th>Ism / email</th><th>Kirish</th><th>Buyurtma</th><th>Oxirgi kirish</th><th>Holat</th><th></th></tr></thead>
          <tbody>{users.map((u) => {
            const isBlocked = blocked.has(u.id);
            return (
              <tr key={u.id}>
                <td>{u.user_metadata?.full_name ?? u.user_metadata?.name ?? "—"}<br /><small className="muted">{u.email}</small></td>
                <td>{u.app_metadata?.provider}</td>
                <td>{orderCount(u.id)}</td>
                <td>{u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString("uz") : "—"}</td>
                <td>{isBlocked ? <span className="error">Bloklangan{blocked.get(u.id) ? `: ${blocked.get(u.id)}` : ""}</span> : "Faol"}</td>
                <td>{isBlocked
                  ? <form action={unblockUser.bind(null, u.id)}><SubmitButton className="btn sm">Blokdan chiqarish</SubmitButton></form>
                  : <form action={blockUser.bind(null, u.id)} className="inline"><input name="reason" placeholder="Sabab (ixtiyoriy)" maxLength={300} /><SubmitButton className="btn sm danger">Bloklash</SubmitButton></form>}</td>
              </tr>
            );
          })}</tbody></table></div>
      ) : <p className="empty">Hozircha Google/Apple bilan kirgan foydalanuvchi yo‘q.</p>}
    </div>
  );
}

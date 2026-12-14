import { requireAdmin } from "@/lib/auth";
import { runHealth } from "@/lib/health";

export default async function HealthPage() {
  await requireAdmin();
  const checks = await runHealth();
  const bad = checks.filter((c) => c.ok === false);
  return (
    <div className="stack page">
      <h1 className="h2">Tizim tekshiruvi</h1>
      <p className="muted">Sozlamalar va baza jadvallari to‘liqmi — bir qarashda. Qizil bandlarning yonidagi "Tuzatish" ko‘rsatmasini bajaring.</p>
      <p className={bad.length ? "toast error" : "toast"} role="status">{bad.length ? `⚠️ ${bad.length} ta muammo topildi` : "✅ Hammasi joyida"}</p>
      <div className="card table"><table><thead><tr><th>Tekshiruv</th><th>Holat</th><th>Tuzatish</th></tr></thead>
        <tbody>{checks.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.ok ? "✅" : "❌"} <span className="muted small">{c.detail}</span></td><td className="small">{c.ok ? "" : c.fix}</td></tr>)}</tbody></table></div>
    </div>
  );
}

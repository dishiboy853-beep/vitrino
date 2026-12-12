import Link from "next/link";
import { AreaChart } from "@/components/admin/chart";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { token } = await requireAdmin();
  const requested = Number((await searchParams).days);
  const days = [7, 30, 90, 365].includes(requested) ? requested : 30;
  const rpc = async <T,>(name: string): Promise<T[]> => {
    const res = await sb(`/rest/v1/rpc/${name}`, { token, method: "POST", body: JSON.stringify({ p_days: days }) });
    return res.ok ? res.json() : [];
  };
  const [views, top] = await Promise.all([rpc<{ day: string; views: number }>("daily_views"), rpc<{ path: string; views: number }>("top_paths")]);
  return (
    <div className="stack page">
      <h1 className="h2">Analitika</h1>
      <div className="row">{[7, 30, 90, 365].map((d) => <Link key={d} href={`/admin/analytics?days=${d}`} className={d === days ? "chip on" : "chip"}>{d} kun</Link>)}</div>
      <section className="card"><AreaChart data={views.map((v) => ({ day: v.day, views: Number(v.views) }))} /></section>
      <section className="card stack"><h2 className="h3">Mashhur sahifalar</h2>{top.length ? top.map((t) => <p key={t.path} className="row between small"><span>{t.path}</span><b>{t.views}</b></p>) : <p className="muted small">Ma’lumot yo‘q.</p>}</section>
    </div>
  );
}

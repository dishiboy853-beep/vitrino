import Link from "next/link";
import { notFound } from "next/navigation";
import { price, type Service } from "@/components/sections/cards";
import { list } from "@/lib/supabase";

type Full = Service & { description: string; image_url: string | null; features: string[]; cta_text: string | null };

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [s] = await list<Full>(`services?select=*&slug=eq.${encodeURIComponent(slug)}&is_visible=eq.true`);
  if (!s) notFound();
  return (
    <article className="section stack">
      <h1 className="h1">{s.title}</h1>
      <p className="muted">{s.summary}</p>
      {s.image_url && <img src={s.image_url} alt={s.title} style={{ borderRadius: 20, width: "100%" }} />}
      <p className="prose">{s.description}</p>
      <ul className="row">{s.features.map((f) => <li key={f} className="chip">{f}</li>)}</ul>
      <p><b>{price(s)}</b>{s.duration_text ? ` · ${s.duration_text}` : ""}</p>
      <Link href={`/order?service=${s.id}`} className="btn primary" style={{ alignSelf: "start" }}>{s.cta_text ?? "Buyurtma berish"}</Link>
    </article>
  );
}

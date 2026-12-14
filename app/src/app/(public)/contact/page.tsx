import type { Metadata } from "next";
import Link from "next/link";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Aloqa" };

export default async function ContactPage() {
  const socials = await list<{ id: string; platform: string; url: string }>("social_links?select=*&is_visible=eq.true&order=sort_order");
  return (
    <section className="section stack">
      <h1 className="h1">Aloqa</h1>
      <p className="muted">Eng tez yo‘l — buyurtma formasi.</p>
      <Link href="/order" className="btn primary" style={{ alignSelf: "start" }}>Ariza qoldirish</Link>
      <div className="row">{socials.map((s) => <a key={s.id} className="chip" href={s.url} target="_blank" rel="noopener noreferrer">{s.platform.replace("_", " ")}</a>)}</div>
    </section>
  );
}

import { AdBanner } from "@/components/layout/ad-banner";
import type { Metadata } from "next";
import { OrderBanner, ServiceCard, type Service } from "@/components/sections/cards";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Xizmatlar" };

export default async function ServicesPage() {
  const services = await list<Service>("services?select=*&is_visible=eq.true&order=sort_order");
  return (
    <section className="section stack">
      <h1 className="h1">Xizmatlar</h1>
      <AdBanner placement="inline" />
      {services.length ? <div className="grid">{services.map((s) => <ServiceCard key={s.id} s={s} />)}</div> : <p className="empty">Xizmatlar ro‘yxati tez orada joylanadi.</p>}
      <OrderBanner />
    </section>
  );
}

import type { Metadata } from "next";
import { OrderBanner } from "@/components/sections/cards";

export const metadata: Metadata = { title: "Biz haqimizda" };

export default function AboutPage() {
  return (
    <section className="section stack">
      <h1 className="h1">Biz haqimizda</h1>
      <p className="muted" style={{ maxWidth: 680 }}>VITRINO — digital studiya. Mobil ilovalar, veb-saytlar, Telegram botlar va AI yechimlarni g‘oyadan ishga tushirishgacha yaratamiz.</p>
      <OrderBanner />
    </section>
  );
}

import type { Metadata } from "next";
import { OrderForm } from "@/components/forms/order-forms";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Buyurtma berish" };

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const services = await list<{ id: string; title: string }>("services?select=id,title&is_visible=eq.true&order=sort_order");
  return (
    <section className="section two">
      <div className="stack"><h1 className="h1">Loyihangizni <span className="grad">boshlaymiz.</span></h1><p className="muted">Ro‘yxatdan o‘tish shart emas. Yuborganingizdan keyin buyurtma raqami va maxfiy kod olasiz.</p></div>
      <OrderForm services={services} selected={service} />
    </section>
  );
}

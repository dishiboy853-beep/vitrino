import { SubmitButton } from "@/components/ui/submit-button";
import type { Metadata } from "next";
import { CustomerLogin } from "@/components/forms/customer-login";
import { OrderForm } from "@/components/forms/order-forms";
import { customerLogout } from "@/features/customer/actions";
import { getCustomer } from "@/lib/customer";
import { list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Buyurtma berish" };

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ service?: string; auth?: string; why?: string }> }) {
  const { service, auth, why } = await searchParams;
  const customer = await getCustomer();
  const services = customer && !customer.blocked ? await list<{ id: string; title: string }>("services?select=id,title&is_visible=eq.true&order=sort_order") : [];
  return (
    <section className="section two">
      <div className="stack"><h1 className="h1">Loyihangizni <span className="grad">boshlaymiz.</span></h1><p className="muted">Google{process.env.NEXT_PUBLIC_APPLE_LOGIN === "1" ? " yoki Apple" : ""} hisobingiz bilan kiring, so‘ng buyurtma yuboring. Yuborganingizdan keyin buyurtma raqami va maxfiy kod olasiz.</p></div>
      {!customer ? <CustomerLogin error={auth === "error"} why={why} next="/order" /> : customer.unavailable ? (
        <div className="card stack" role="alert"><h2 className="h2">Tizim hali sozlanmagan</h2><p className="muted">Hisob tekshiruvi ishlamayapti. Admin: Tizim tekshiruvi sahifasini oching.</p></div>
      ) : customer.blocked ? (
        <div className="card stack" role="alert"><h2 className="h2">Hisobingiz bloklangan</h2><p className="muted">Bu hisob bilan buyurtma berib bo‘lmaydi. Xato deb o‘ylasangiz, biz bilan bog‘laning.</p>
          <form action={customerLogout}><SubmitButton className="btn">Chiqish</SubmitButton></form></div>
      ) : (
        <div className="stack">
          <div className="card who"><span>{customer.name || customer.email}<br /><small className="muted">{customer.email}</small></span>
            <form action={customerLogout}><SubmitButton className="btn sm">Chiqish</SubmitButton></form></div>
          <OrderForm services={services} selected={service} name={customer.name} email={customer.email ?? ""} />
        </div>
      )}
    </section>
  );
}

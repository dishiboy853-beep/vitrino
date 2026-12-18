import type { Metadata } from "next";
import Link from "next/link";
import { getSettings, trialText } from "@/lib/bf";
import { BotWizard } from "@/components/forms/bot-wizard";
import { CustomerLogin } from "@/components/forms/customer-login";
import { getCustomer } from "@/lib/customer";

export const metadata: Metadata = { title: "Yangi bot yaratish", robots: { index: false } };

export default async function NewBot() {
  const c = await getCustomer();
  return (
    <section className="section stack" style={{ maxWidth: 720, marginInline: "auto" }}>
      <Link href="/my-bots" className="link small">← Mening botlarim</Link>
      <h1 className="h2">Yangi bot yaratish</h1>
      {c && !c.blocked ? <BotWizard trial={trialText((await getSettings()).trial_hours)} /> : <CustomerLogin next="/my-bots/new" title="Bot yaratish uchun kiring" />}
    </section>
  );
}

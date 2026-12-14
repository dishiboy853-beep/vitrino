"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCustomer } from "@/lib/customer";
import { allow } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { tg } from "@/lib/telegram";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BOT_TOKEN = /^\d{5,15}:[A-Za-z0-9_-]{25,}$/;
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
const go = (key: "ok" | "err", message: string): never => redirect(`/bot-factory?${key}=${encodeURIComponent(message)}`);

export async function createFactoryBot(form: FormData) {
  const customer = await getCustomer();
  if (!customer || customer.blocked || customer.unavailable) return redirect("/account?auth=error");
  if (!(await allow(`factory:create:${customer.id}`, 3, 3600))) return go("err", "Bir soatda ko‘pi bilan 3 ta bot yaratish mumkin.");
  if (!process.env.OPENAI_API_KEY) return go("err", "BOT FACTORY AI hali sozlanmagan. Sayt administratori OPENAI_API_KEY ni serverga qo‘shishi kerak.");
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const token = String(form.get("token") ?? "").trim();
  const instructions = String(form.get("instructions") ?? "").trim().slice(0, 5000);
  if (name.length < 2 || instructions.length < 20) return go("err", "Bot nomi va kamida 20 belgili vazifasini kiriting.");
  if (!BOT_TOKEN.test(token)) return go("err", "Telegram token formati noto‘g‘ri. @BotFather bergan tokenni kiriting.");
  const me = await tg(token, "getMe");
  if (!me.ok || !me.result?.username) return go("err", "Telegram token tasdiqlanmadi. @BotFather orqali tekshiring.");
  const username = String(me.result.username);
  const secret = randomBytes(24).toString("hex");
  const res = await sb("/rest/v1/factory_bots", { service: true, method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ user_id: customer.id, name, username, token, webhook_secret: secret, instructions, status: "trial" }) });
  if (!res.ok) return go("err", res.status === 404 ? "BOT FACTORY bazasi o‘rnatilmagan. Admin 0008_bot_factory.sql migratsiyasini ishga tushirsin." : "Bot saqlanmadi. Birozdan keyin qayta urinib ko‘ring.");
  const [bot] = (await res.json()) as { id: string }[];
  if (!bot?.id) return go("err", "Bot yaratildi, lekin identifikatori olinmadi. Admin bilan bog‘laning.");
  const base = siteUrl();
  if (!base.startsWith("https://")) {
    await sb(`/rest/v1/factory_bots?id=eq.${bot.id}`, { service: true, method: "DELETE" });
    return go("err", "Bot ulash uchun NEXT_PUBLIC_SITE_URL HTTPS manzil bo‘lishi kerak. Saytni deploy qiling.");
  }
  const hook = await tg(token, "setWebhook", { url: `${base}/api/factory/${bot.id}`, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
  if (!hook.ok) {
    await sb(`/rest/v1/factory_bots?id=eq.${bot.id}`, { service: true, method: "DELETE" });
    return go("err", "Telegram webhook ulanmagan. Token yoki domen sozlamalarini tekshiring.");
  }
  await sb("/rest/v1/factory_bot_events", { service: true, method: "POST", body: JSON.stringify({ bot_id: bot.id, event: "trial_started", detail: "1 kunlik bepul sinov boshlandi" }) });
  revalidatePath("/bot-factory");
  go("ok", `@${username} muvaffaqiyatli ulandi. 1 kunlik bepul sinov boshlandi!`);
}

export async function requestFactoryPayment(id: string, form: FormData) {
  const customer = await getCustomer();
  if (!customer || customer.blocked || !UUID.test(id)) return redirect("/account?auth=error");
  const note = String(form.get("payment_note") ?? "").trim().slice(0, 300);
  const res = await sb(`/rest/v1/factory_bots?id=eq.${id}&user_id=eq.${customer.id}&select=id,status,trial_ends_at`, { service: true });
  const [bot] = res.ok ? (await res.json()) as { id: string; status: string; trial_ends_at: string }[] : [];
  if (!bot) return go("err", "Bot topilmadi.");
  if (bot.status === "active") return go("ok", "Bu bot allaqachon faol.");
  if (bot.status === "paused") return go("err", "Bot vaqtincha to‘xtatilgan. Admin bilan bog‘laning.");
  const update = await sb(`/rest/v1/factory_bots?id=eq.${id}&user_id=eq.${customer.id}`, { service: true, method: "PATCH", body: JSON.stringify({ status: "payment_pending", payment_note: note, updated_at: new Date().toISOString() }) });
  if (!update.ok) return go("err", "To‘lov so‘rovi yuborilmadi.");
  await sb("/rest/v1/factory_bot_events", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, event: "payment_requested", detail: note || "Mijoz to‘lovni tekshirishni so‘radi" }) });
  revalidatePath("/admin/factory");
  go("ok", "To‘lov tekshirish uchun yuborildi. Admin tasdiqlagach bot qayta ishlaydi.");
}

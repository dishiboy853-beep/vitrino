"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { BOT_TOKEN } from "@/lib/tg-commands";
import { getBots, send, tg } from "@/lib/telegram";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const done = (kind: "ok" | "err", msg: string): never => { revalidatePath("/admin/bots"); redirect(`/admin/bots?${kind}=${encodeURIComponent(msg)}`); };
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "");
// Baza xatosini tushunarli qiladi (ko'pincha SQL ishga tushirilmagan bo'ladi).
async function dbReason(res: Response) {
  const j = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
  if (res.status === 404 || j.code === "PGRST205" || j.code === "42P01") return "Baza jadvali topilmadi: 0006_features.sql ni Supabase SQL Editor'da ishga tushiring.";
  if (res.status === 401 || res.status === 403) return "Server kaliti ishlamadi: Vercel'da SUPABASE_SERVICE_ROLE_KEY ni tekshiring.";
  if (j.code === "23505") return "Bu bot allaqachon qo‘shilgan.";
  return `Baza xatosi (kod ${res.status}${j.code ? `/${j.code}` : ""}).`;
}
const bot = async (id: string) => (UUID.test(id) ? (await getBots(false)).find((b) => b.id === id) : undefined);

export async function addBot(form: FormData) {
  await requireAdmin();
  const token = String(form.get("token") ?? "").trim();
  const chat = String(form.get("admin_chat_id") ?? "").trim();
  if (!BOT_TOKEN.test(token)) return done("err", "Token noto‘g‘ri ko‘rinishda. @BotFather bergan to‘liq tokenni kiriting.");
  if (chat && !/^-?\d{1,15}$/.test(chat)) return done("err", "Chat ID faqat raqam bo‘lsin.");
  const me = await tg(token, "getMe");
  if (!me.ok) return done("err", me.description === "Telegram bilan aloqa yo‘q" ? "Server Telegram bilan bog‘lana olmadi. Birozdan keyin urinib ko‘ring." : "Telegram tokenni qabul qilmadi (noto‘g‘ri yoki eskirgan). @BotFather dan tekshiring.");
  const username = String(me.result?.username ?? "");
  const name = String(form.get("name") ?? "").trim().slice(0, 60) || username || "Bot";
  const secret = randomBytes(24).toString("hex");
  const res = await sb("/rest/v1/telegram_bots", { service: true, method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ name, username, token, webhook_secret: secret, admin_chat_id: chat ? Number(chat) : null }) });
  if (!res.ok) return done("err", await dbReason(res));
  const [row] = (await res.json().catch(() => [])) as { id: string }[];
  if (!row) return done("err", "Bot saqlandi, lekin ID olinmadi. Sahifani yangilang.");
  if (!siteUrl().startsWith("https://")) return done("ok", `@${username} saqlandi. Webhook faqat https saytda ulanadi (NEXT_PUBLIC_SITE_URL).`);
  const hook = await tg(token, "setWebhook", { url: `${siteUrl()}/api/telegram/${row.id}`, secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
  return done(hook.ok ? "ok" : "err", hook.ok ? `@${username} qo‘shildi va ulandi ✅` : `@${username} saqlandi, lekin webhook ulanmadi. "Qayta ulash" tugmasini bosing.`);
}

export async function reconnectBot(id: string) {
  await requireAdmin();
  const b = await bot(id);
  if (!b) return done("err", "Bot topilmadi.");
  if (!siteUrl().startsWith("https://")) return done("err", "NEXT_PUBLIC_SITE_URL https:// bilan boshlanishi kerak.");
  const hook = await tg(b.token, "setWebhook", { url: `${siteUrl()}/api/telegram/${b.id}`, secret_token: b.webhook_secret, allowed_updates: ["message"] });
  return done(hook.ok ? "ok" : "err", hook.ok ? "Webhook ulandi ✅" : "Webhook ulanmadi.");
}

export async function toggleBot(id: string) {
  await requireAdmin();
  const b = await bot(id);
  if (!b) return done("err", "Bot topilmadi.");
  await sb(`/rest/v1/telegram_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ is_active: !b.is_active }) });
  return done("ok", b.is_active ? "Bot to‘xtatildi." : "Bot yoqildi.");
}

export async function deleteBot(id: string) {
  await requireAdmin();
  const b = await bot(id);
  if (!b) return done("err", "Bot topilmadi.");
  await tg(b.token, "deleteWebhook");
  await sb(`/rest/v1/telegram_bots?id=eq.${id}`, { service: true, method: "DELETE" });
  return done("ok", "Bot o‘chirildi.");
}

export async function setAdminChat(id: string, form: FormData) {
  await requireAdmin();
  const chat = String(form.get("admin_chat_id") ?? "").trim();
  if (!UUID.test(id) || (chat && !/^-?\d{1,15}$/.test(chat))) return done("err", "Chat ID faqat raqam bo‘lsin.");
  await sb(`/rest/v1/telegram_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ admin_chat_id: chat ? Number(chat) : null }) });
  return done("ok", "Admin chat saqlandi.");
}

export async function testBot(id: string) {
  await requireAdmin();
  const b = await bot(id);
  if (!b?.admin_chat_id) return done("err", "Avval admin Chat ID ni kiriting (botga /id deb yozing).");
  const r = await send(b.token, b.admin_chat_id, "✅ VITRINO: test xabar. Bot ishlayapti.");
  return done(r.ok ? "ok" : "err", r.ok ? "Test xabar yuborildi ✅" : "Xabar yuborilmadi. Chat ID to‘g‘rimi va botga /start yozganmisiz?");
}

// Obunachilarga ommaviy xabar (bir martada 200 tagacha)
export async function broadcast(id: string, form: FormData) {
  await requireAdmin();
  const text = String(form.get("text") ?? "").trim().slice(0, 3500);
  const b = await bot(id);
  if (!b || !text) return done("err", "Xabar matnini yozing.");
  const res = await sb(`/rest/v1/telegram_subscribers?select=chat_id&bot_id=eq.${id}&limit=200`, { service: true });
  const subs = res.ok ? ((await res.json()) as { chat_id: number }[]) : [];
  if (!subs.length) return done("err", "Hozircha obunachi yo‘q. Mijozlar botga /start yozsa, bu yerda paydo bo‘ladi.");
  let sent = 0;
  for (let i = 0; i < subs.length; i += 20) {
    const r = await Promise.all(subs.slice(i, i + 20).map((s) => send(b.token, s.chat_id, text)));
    sent += r.filter((x) => x.ok).length;
  }
  return done("ok", `${sent} / ${subs.length} ta obunachiga yuborildi.`);
}

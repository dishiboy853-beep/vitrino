"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { allow } from "@/lib/auth";
import { getCustomer } from "@/lib/customer";
import { BOT_COLS, KINDS, TOKEN_RE, UUID, audit, decrypt, encrypt, getSettings, hookOff, hookOn, isLive, log, newSecret, notify, enforceExpiry, type BfBot } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { notifyAdmins, tg } from "@/lib/telegram";

export type BfState = { message?: string };
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const back = (id: string, m: string, err = false): never => redirect(`/my-bots/${id}?${err ? "err" : "ok"}=${encodeURIComponent(m)}`);

// Faqat o'z boti: egalik har safar serverda tekshiriladi.
async function own(id: string) {
  const c = await getCustomer();
  if (!c || c.blocked || !UUID.test(id)) return null;
  const r = await sb(`/rest/v1/bf_bots?select=${BOT_COLS},token_enc,webhook_secret&id=eq.${id}&user_id=eq.${c.id}&deleted_at=is.null`, { service: true });
  const [bot] = r.ok ? ((await r.json()) as (BfBot & { token_enc: string; webhook_secret: string })[]) : [];
  return bot ? { c, bot, token: decrypt(bot.token_enc) } : null;
}

export async function createBot(_: BfState, form: FormData): Promise<BfState> {
  const c = await getCustomer();
  if (!c || c.blocked) return { message: "Avval hisobga kiring." };
  if (!(await allow(`bfcreate:${c.id}`, 6, 3600))) return { message: "Juda ko‘p urinish. Keyinroq qayta urinib ko‘ring." };
  const name = text(form, "name", 60), kind = text(form, "kind", 20), description = text(form, "description", 500), token = text(form, "token", 80);
  if (name.length < 2) return { message: "Bot nomi kamida 2 belgi bo‘lsin." };
  if (!(kind in KINDS)) return { message: "Bot turini tanlang." };
  if (!TOKEN_RE.test(token)) return { message: "Token formati noto‘g‘ri. BotFather bergan to‘liq tokenni kiriting (masalan 123456789:AA…)." };
  const s = await getSettings();
  const cnt = await sb(`/rest/v1/bf_bots?select=id&user_id=eq.${c.id}&deleted_at=is.null`, { service: true });
  if (cnt.ok && ((await cnt.json()) as unknown[]).length >= s.max_bots) return { message: `Bir hisobda ${s.max_bots} tagacha bot bo‘lishi mumkin.` };
  const me = await tg(token, "getMe");
  if (!me.ok || !me.result) return { message: "Telegram bu tokenni qabul qilmadi. Tokenni BotFather’dan qayta nusxalang." };
  const tgId = Number(me.result.id), username = typeof me.result.username === "string" ? me.result.username : null;
  const res = await sb("/rest/v1/bf_bots", {
    service: true, method: "POST", headers: { Prefer: "return=representation" },
    body: JSON.stringify({ user_id: c.id, name, kind, description, token_enc: encrypt(token), tg_bot_id: tgId, username, webhook_secret: newSecret() }),
  });
  if (res.status === 409) return { message: "Bu Telegram bot avval ro‘yxatdan o‘tgan. Sinov bir bot uchun bir marta beriladi — yordam uchun admin bilan bog‘laning." };
  if (!res.ok) return { message: "Bot saqlanmadi. 0010 SQL ishga tushirilganini tekshiring yoki keyinroq urinib ko‘ring." };
  const [row] = (await res.json()) as { id: string }[];
  await log(row.id, "info", "Bot yaratildi, admin tasdig‘i kutilmoqda");
  await notify(c.id, `«${name}» yaratildi`, "Admin tasdiqlagach 24 soatlik bepul sinov boshlanadi.", `/my-bots/${row.id}`);
  await notifyAdmins(`🤖 Bot Factory: yangi bot «${name}» (${KINDS[kind]}) — tasdiq kutilmoqda. /admin/bot-orders`);
  revalidatePath("/my-bots");
  redirect(`/my-bots/${row.id}?ok=${encodeURIComponent("Bot yaratildi. Admin tasdiqlashini kuting.")}`);
}

// Mijoz botni faqat sinov/to'lov muddati ichida yoqa oladi. Faollashtirish huquqi adminda.
export async function toggleRun(id: string) {
  const o = await own(id); if (!o) return;
  if (!(await allow(`bftoggle:${o.c.id}`, 20, 600))) return back(id, "Juda ko‘p urinish.", true);
  if (o.bot.running) {
    if (o.token) await hookOff(o.token);
    await sb(`/rest/v1/bf_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ running: false }) });
    await log(id, "info", "Mijoz botni to‘xtatdi");
    revalidatePath(`/my-bots/${id}`); return back(id, "Bot to‘xtatildi.");
  }
  if (!isLive(o.bot)) return back(id, "Bot faol emas: sinov yoki to‘lov muddati tugagan.", true);
  if (!o.token) return back(id, "Token o‘qilmadi. Tokenni qayta kiriting.", true);
  const r = await hookOn(o.bot, o.token, o.bot.webhook_secret);
  if (!r.ok) { await log(id, "error", "Webhook ulanmadi"); return back(id, "Telegram webhook’ni ulamadi. Keyinroq urinib ko‘ring.", true); }
  await sb(`/rest/v1/bf_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ running: true }) });
  await log(id, "info", "Mijoz botni ishga tushirdi");
  revalidatePath(`/my-bots/${id}`); return back(id, "Bot ishga tushdi.");
}

export async function updateBot(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  const name = text(form, "name", 60), description = text(form, "description", 500), welcome = text(form, "welcome", 1000) || "Salom! Xush kelibsiz 👋", auto = text(form, "auto_reply", 1000);
  if (name.length < 2) return back(id, "Nom kamida 2 belgi bo‘lsin.", true);
  await sb(`/rest/v1/bf_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ name, description, welcome, auto_reply: auto }) });
  await log(id, "info", "Sozlamalar yangilandi");
  revalidatePath(`/my-bots/${id}`); back(id, "Saqlandi ✅");
}

// Token yangilash: faqat SHU Telegram botniki bo'lishi shart (sinovni qayta olish uchun boshqa bot ulab bo'lmaydi).
export async function replaceToken(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  if (!(await allow(`bftoken:${o.c.id}`, 6, 3600))) return back(id, "Juda ko‘p urinish.", true);
  const token = text(form, "token", 80);
  if (!TOKEN_RE.test(token)) return back(id, "Token formati noto‘g‘ri.", true);
  const me = await tg(token, "getMe");
  if (!me.ok || !me.result) return back(id, "Telegram bu tokenni qabul qilmadi.", true);
  const r = await sb(`/rest/v1/bf_bots?select=tg_bot_id&id=eq.${id}`, { service: true });
  const [row] = r.ok ? ((await r.json()) as { tg_bot_id: number }[]) : [];
  if (!row || Number(me.result.id) !== Number(row.tg_bot_id)) return back(id, "Bu boshqa botning tokeni. Faqat shu botning yangi tokenini kiriting.", true);
  await sb(`/rest/v1/bf_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ token_enc: encrypt(token) }) });
  if (o.bot.running && isLive(o.bot)) await hookOn(o.bot, token, o.bot.webhook_secret);
  await log(id, "info", "Token yangilandi");
  revalidatePath(`/my-bots/${id}`); back(id, "Token yangilandi ✅");
}

export async function deleteMyBot(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  if (text(form, "confirm", 60).toLowerCase() !== o.bot.name.toLowerCase()) return back(id, "Tasdiqlash uchun bot nomini aniq yozing.", true);
  if (o.token) await hookOff(o.token);
  // Yumshoq o'chirish: Telegram bot ID saqlanadi, shuning uchun o'sha bot bilan sinov qayta olinmaydi.
  await sb(`/rest/v1/bf_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ deleted_at: new Date().toISOString(), running: false, token_enc: encrypt("deleted") }) });
  await log(id, "info", "Bot o‘chirildi");
  revalidatePath("/my-bots"); redirect("/my-bots");
}

const IMG = [
  { mime: "image/jpeg", ext: "jpg", ok: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 },
  { mime: "image/png", ext: "png", ok: (b: Uint8Array) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { mime: "image/webp", ext: "webp", ok: (b: Uint8Array) => b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57 && b[9] === 0x45 },
];
export async function submitPayment(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  if (o.bot.status === "pending" || o.bot.status === "rejected") return back(id, "Avval admin botni tasdiqlashi kerak.", true);
  if (!(await allow(`bfpay:${o.c.id}`, 6, 3600))) return back(id, "Juda ko‘p urinish.", true);
  const planId = text(form, "plan", 40);
  if (!UUID.test(planId)) return back(id, "Tarifni tanlang.", true);
  const pr = await sb(`/rest/v1/bf_plans?select=id,name,price,days&id=eq.${planId}&active=eq.true`, { service: true });
  const [plan] = pr.ok ? ((await pr.json()) as { id: string; name: string; price: number; days: number }[]) : [];
  if (!plan) return back(id, "Tarif topilmadi.", true);
  const open = await sb(`/rest/v1/bf_payments?select=id&bot_id=eq.${id}&status=in.(pending,reviewing)`, { service: true });
  if (open.ok && ((await open.json()) as unknown[]).length) return back(id, "Oldingi to‘lovingiz hali tekshirilmoqda.", true);
  const f = form.get("proof");
  if (!(f instanceof File) || f.size === 0) return back(id, "To‘lov chekining rasmini yuklang.", true);
  if (f.size > 3 * 1024 * 1024) return back(id, "Rasm 3 MB dan kichik bo‘lsin.", true);
  const bytes = new Uint8Array(await f.arrayBuffer());
  const kind = IMG.find((k) => k.ok(bytes));
  if (!kind) return back(id, "Faqat JPG, PNG yoki WebP rasm yuklang.", true);
  const path = `bf/${id}/${crypto.randomUUID()}.${kind.ext}`;
  const put = await sb(`/storage/v1/object/order-files/${path}`, { service: true, method: "POST", headers: { "Content-Type": kind.mime }, body: bytes as BodyInit });
  if (!put.ok) return back(id, "Chek yuklanmadi. Qayta urinib ko‘ring.", true);
  const ins = await sb("/rest/v1/bf_payments", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, user_id: o.c.id, plan_id: plan.id, plan_name: plan.name, plan_days: plan.days, amount: plan.price, proof_path: path, note: text(form, "note", 300) || null }) });
  if (!ins.ok) return back(id, "To‘lov saqlanmadi.", true);
  await log(id, "info", `To‘lov yuborildi: ${plan.name}`);
  await notify(o.c.id, "To‘lov kutilmoqda", `«${o.bot.name}» uchun to‘lov admin tekshiruviga yuborildi.`, `/my-bots/${id}`);
  await notifyAdmins(`💳 Bot Factory: «${o.bot.name}» uchun to‘lov keldi (${plan.name}, ${plan.price.toLocaleString("ru-RU")} so‘m). /admin/bot-orders`);
  revalidatePath(`/my-bots/${id}`); back(id, "To‘lov yuborildi. Admin tekshirgach bot faollashadi.");
}

export async function cancelPayment(botId: string, payId: string) {
  const o = await own(botId); if (!o || !UUID.test(payId)) return;
  await sb(`/rest/v1/bf_payments?id=eq.${payId}&bot_id=eq.${botId}&status=in.(pending,reviewing)`, { service: true, method: "PATCH", body: JSON.stringify({ status: "cancelled" }) });
  revalidatePath(`/my-bots/${botId}`); back(botId, "To‘lov bekor qilindi.");
}

export async function readNotices() {
  const c = await getCustomer(); if (!c) return;
  await sb(`/rest/v1/bf_notifications?user_id=eq.${c.id}&read_at=is.null`, { service: true, method: "PATCH", body: JSON.stringify({ read_at: new Date().toISOString() }) });
  revalidatePath("/my-bots");
}
export async function refreshBots() { const c = await getCustomer(); if (c) await enforceExpiry(c.id); }

"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { allow } from "@/lib/auth";
import { getCustomer } from "@/lib/customer";
import { applyMenu, CHANNEL_RE, parseChannels, enabledKinds, getConfig, patchConfig, BOT_COLS, KINDS, TOKEN_RE, UUID, audit, decrypt, encrypt, getSettings, trialText, hookOff, hookOn, isLive, log, newSecret, notify, enforceExpiry, type BfBot } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { notifyAdmins, tg, tgUpload } from "@/lib/telegram";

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
  if (!enabledKinds().includes(kind)) return { message: "Hozircha faqat kino bot yaratiladi. Boshqa turlar tez orada qo‘shiladi." };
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
  await notify(c.id, `«${name}» yaratildi`, `Admin tasdiqlagach ${trialText((await getSettings()).trial_hours)} bepul sinov boshlanadi.`, `/my-bots/${row.id}`);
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

// ---------- Bot mazmuni: tugmalar, kinolar, Mini App katalogi ----------
const HTTPS = /^https:\/\/[^\s<>"']{4,480}$/;
const LIMITS = { button: 20, movie: 300, item: 60 } as const;
const KIND_OF: Record<string, "movie" | "item" | undefined> = { movie: "movie", miniapp: "item" };

async function addRow(id: string, kind: "button" | "movie" | "item", row: Record<string, unknown>, msg: string) {
  const r = await sb(`/rest/v1/bf_items?select=id&bot_id=eq.${id}&kind=eq.${kind}`, { service: true });
  if (!r.ok) return back(id, "Saqlab bo‘lmadi. 0011 SQL ishga tushirilganini tekshiring.", true);
  if (((await r.json()) as unknown[]).length >= LIMITS[kind]) return back(id, `Ko‘pi bilan ${LIMITS[kind]} ta qo‘shish mumkin.`, true);
  const ins = await sb("/rest/v1/bf_items", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, kind, ...row }) });
  if (ins.status === 409) return back(id, "Bu kod allaqachon band. Boshqa kod yozing.", true);
  if (!ins.ok) return back(id, "Saqlanmadi. 0011 SQL ishga tushirilganini tekshiring.", true);
  await log(id, "info", msg); revalidatePath(`/my-bots/${id}`); return back(id, "Saqlandi ✅");
}

export async function addButton(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  if (!(await allow(`bfitem:${o.c.id}`, 60, 600))) return back(id, "Juda ko‘p urinish.", true);
  const title = text(form, "title", 30), body = text(form, "body", 1000);
  if (!title || !body) return back(id, "Tugma nomi va javob matnini yozing.", true);
  return addRow(id, "button", { title, body }, `Tugma qo‘shildi: ${title}`);
}
export async function addMovie(id: string, form: FormData) {
  const o = await own(id); if (!o || o.bot.kind !== "movie") return;
  if (!(await getConfig(id)).channel_ok) return back(id, "Avval kanalni ulang va botning kanalda administrator ekanini tasdiqlang.", true);
  if (!(await allow(`bfitem:${o.c.id}`, 60, 600))) return back(id, "Juda ko‘p urinish.", true);
  const title = text(form, "title", 80), body = text(form, "body", 500), url = text(form, "url", 480);
  let code = text(form, "code", 30).replace(/^#/, "");
  if (!title) return back(id, "Kino nomini yozing.", true);
  if (code && !/^[A-Za-z0-9_-]{1,30}$/.test(code)) return back(id, "Kod faqat harf, raqam, - va _ dan iborat bo‘lsin.", true);
  if (url && !HTTPS.test(url)) return back(id, "Havola https:// bilan boshlansin (masalan https://t.me/kanal/123).", true);
  if (!code) {
    const r = await sb(`/rest/v1/bf_items?select=code&bot_id=eq.${id}&kind=eq.movie`, { service: true });
    const nums = r.ok ? ((await r.json()) as { code: string | null }[]).map((x) => Number(x.code)).filter(Number.isFinite) : [];
    code = String((nums.length ? Math.max(...nums) : 0) + 1);
  }
  return addRow(id, "movie", { code, title, body, url: url || null }, `Kino qo‘shildi: ${title}`);
}
export async function addCatalogItem(id: string, form: FormData) {
  const o = await own(id); if (!o || o.bot.kind !== "miniapp") return;
  if (!(await allow(`bfitem:${o.c.id}`, 60, 600))) return back(id, "Juda ko‘p urinish.", true);
  const title = text(form, "title", 80), body = text(form, "body", 500), price = text(form, "price", 40), url = text(form, "url", 480);
  if (!title) return back(id, "Nomini yozing.", true);
  if (url && !HTTPS.test(url)) return back(id, "Rasm havolasi https:// bilan boshlansin.", true);
  return addRow(id, "item", { title, body, price: price || null, url: url || null }, `Katalogga qo‘shildi: ${title}`);
}
export async function deleteItem(id: string, itemId: string) {
  const o = await own(id); if (!o || !UUID.test(itemId)) return;
  await sb(`/rest/v1/bf_items?id=eq.${itemId}&bot_id=eq.${id}`, { service: true, method: "DELETE" });
  revalidatePath(`/my-bots/${id}`); back(id, "O‘chirildi.");
}
export async function saveContent(id: string, form: FormData) {
  const o = await own(id); if (!o || !KIND_OF[o.bot.kind]) return;
  const contact = text(form, "app_contact", 200), chRaw = text(form, "force_channel", 120), chList = parseChannels(chRaw), ch = chList.join(", ");
  if (contact && !HTTPS.test(contact)) return back(id, "Aloqa havolasi https:// yoki https://t.me/… bo‘lsin.", true);
  if (chRaw.trim() && (!chList.length || chRaw.split(/[\s,;]+/).filter(Boolean).length > 3)) return back(id, "Kanallar @username ko‘rinishida, vergul bilan (3 tagacha): @kanal1, @kanal2", true);
  const cur = await getConfig(id);
  const val = (k: string, max: number) => (form.has(k) ? text(form, k, max) : undefined);
  const patch = { app_title: val("app_title", 60), app_about: val("app_about", 600), app_contact: form.has("app_contact") ? contact : undefined, not_found: val("not_found", 300), force_channel: form.has("force_channel") ? ch : undefined, movie_mode: form.has("movie_mode") ? (text(form, "movie_mode", 8) === "miniapp" ? "miniapp" : "menu") as "menu" | "miniapp" : undefined };
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  const res = await patchConfig(id, { ...cur, ...clean });
  if (!res.ok) return back(id, "Saqlanmadi.", true);
  if (o.bot.kind === "movie" && form.has("movie_mode") && o.bot.running && o.token) await applyMenu(o.bot, o.token);
  revalidatePath(`/my-bots/${id}`); revalidatePath(`/tg/${id}`); back(id, "Saqlandi ✅");
}

// Tayyor Mini App shablonlari: namunaviy qatorlar qo'shiladi, egasi o'zgartiradi yoki o'chiradi.
const TEMPLATES: Record<string, { title: string; about: string; items: [string, string][] }> = {
  shop: { title: "Mening do‘konim", about: "Sifatli mahsulotlar, tez yetkazib berish.", items: [["Mahsulot 1 (namuna)", "Narxini o‘zgartiring"], ["Mahsulot 2 (namuna)", "Narxini o‘zgartiring"], ["Mahsulot 3 (namuna)", "Narxini o‘zgartiring"]] },
  food: { title: "Restoran menyusi", about: "Eng mazali taomlar. Buyurtma uchun bog‘laning.", items: [["Taom 1 (namuna)", "Tarkibini yozing"], ["Taom 2 (namuna)", "Tarkibini yozing"], ["Ichimlik (namuna)", "Hajmini yozing"]] },
  service: { title: "Xizmatlarimiz", about: "Professional xizmatlar. Qo‘ng‘iroq qiling yoki yozing.", items: [["Xizmat 1 (namuna)", "Nima kiradi?"], ["Xizmat 2 (namuna)", "Nima kiradi?"], ["Maslahat (namuna)", "Bepul"]] },
};
export async function applyTemplate(id: string, key: string) {
  const o = await own(id); const t = TEMPLATES[key]; if (!o || o.bot.kind !== "miniapp" || !t) return;
  const has = await sb(`/rest/v1/bf_items?select=id&bot_id=eq.${id}&kind=eq.item&limit=1`, { service: true });
  if (has.ok && ((await has.json()) as unknown[]).length) return back(id, "Katalog bo‘sh emas. Avval mavjud qatorlarni o‘chiring.", true);
  const cur = await getConfig(id);
  await patchConfig(id, { app_title: cur.app_title || t.title, app_about: cur.app_about || t.about });
  await sb("/rest/v1/bf_items", { service: true, method: "POST", body: JSON.stringify(t.items.map(([title, body], i) => ({ bot_id: id, kind: "item", title, body, sort: i }))) });
  await log(id, "info", `Shablon qo‘llandi: ${key}`);
  revalidatePath(`/my-bots/${id}`); revalidatePath(`/tg/${id}`); back(id, "Shablon qo‘shildi — endi nomlar va narxlarni o‘zingiznikiga almashtiring.");
}

// ---------- Obunachilarga ommaviy xabar ----------
export async function broadcastToSubs(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  const msg = text(form, "text", 1000);
  if (msg.length < 2) return back(id, "Xabar matnini yozing.", true);
  if (!o.bot.running || !isLive(o.bot) || !o.token) return back(id, "Xabar yuborish uchun bot ishlab turishi kerak.", true);
  if (!(await allow(`bfbc:${o.c.id}`, 3, 3600))) return back(id, "Soatiga 3 martagacha ommaviy xabar yuborish mumkin.", true);
  const r = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${id}&blocked=eq.false&order=last_seen.desc&limit=300`, { service: true });
  if (!r.ok) return back(id, "Obunachilar jadvali topilmadi. 0012 SQL ishga tushirilganini tekshiring.", true);
  const subs = (await r.json()) as { chat_id: number }[];
  if (!subs.length) return back(id, "Hozircha obunachilar yo‘q (botga kimdir yozishi kerak).", true);
  let sent = 0, failed = 0; const gone: number[] = [];
  for (let i = 0; i < subs.length; i += 15) {
    await Promise.all(subs.slice(i, i + 15).map(async (s) => {
      const x = await tg(o.token!, "sendMessage", { chat_id: s.chat_id, text: msg, disable_web_page_preview: true });
      if (x.ok) sent++; else { failed++; if (/blocked|deactivated|chat not found/i.test(x.description ?? "")) gone.push(s.chat_id); }
    }));
  }
  if (gone.length) await sb(`/rest/v1/bf_subscribers?bot_id=eq.${id}&chat_id=in.(${gone.join(",")})`, { service: true, method: "PATCH", body: JSON.stringify({ blocked: true }) });
  await log(id, "info", `Ommaviy xabar: ${sent} ta yetkazildi, ${failed} ta xato`);
  revalidatePath(`/my-bots/${id}`); back(id, `Yuborildi: ${sent} ta. Yetkazilmadi: ${failed} ta.`);
}


// ---------- Kino kanali: bot admin ekanini tasdiqlash (kino joylash shundan keyin ochiladi) ----------
export async function verifyChannel(id: string, form: FormData) {
  const o = await own(id); if (!o || o.bot.kind !== "movie" || !o.token) return;
  if (!(await allow(`bfchan:${o.c.id}`, 20, 600))) return back(id, "Juda ko‘p urinish. Biroz kuting.", true);
  const ch = text(form, "movie_channel", 60).replace(/^https?:\/\/t\.me\//, "@").replace(/\/.*$/, "");
  if (!CHANNEL_RE.test(ch)) return back(id, "Kanal nomini @kanalim ko‘rinishida yozing (ochiq/public kanal bo‘lishi kerak).", true);
  const botId = Number(o.token.split(":")[0]);
  const [cm, chat] = await Promise.all([tg(o.token, "getChatMember", { chat_id: ch, user_id: botId }), tg(o.token, "getChat", { chat_id: ch })]);
  const r = (cm.result ?? {}) as { status?: string; can_post_messages?: boolean };
  const isAdmin = cm.ok && (r.status === "creator" || (r.status === "administrator" && r.can_post_messages !== false));
  if (!isAdmin) {
    await patchConfig(id, { movie_channel: ch, channel_ok: false });
    return back(id, cm.ok ? "Bot bu kanalda administrator emas (yoki xabar joylash huquqi yo‘q). Botni kanalga administrator qilib qo‘shing va qayta tekshiring." : "Kanal topilmadi yoki bot unga qo‘shilmagan. Kanal nomini tekshiring va botni administrator qiling.", true);
  }
  const title = String((chat.result as { title?: string } | undefined)?.title ?? ch).slice(0, 80);
  await patchConfig(id, { movie_channel: ch, channel_ok: true, channel_title: title });
  await log(id, "info", `Kino kanali tasdiqlandi: ${ch}`);
  revalidatePath(`/my-bots/${id}`); return back(id, `✅ Bot «${title}» kanalida administrator. Endi kino joylashingiz mumkin.`);
}

// ---------- Qurilmadan video yuklash: brauzer → Supabase Storage (to'g'ridan-to'g'ri) → server → Telegram kanal ----------
const MAX_VIDEO = 50 * 1024 * 1024;
const EXT = /^(mp4|mov|webm|mkv)$/;
export type UpState = { ok: boolean; message: string; url?: string; path?: string };

export async function prepareUpload(id: string, ext: string, size: number): Promise<UpState> {
  const o = await own(id); if (!o || o.bot.kind !== "movie") return { ok: false, message: "Bot topilmadi." };
  const cfg = await getConfig(id);
  if (!cfg.channel_ok) return { ok: false, message: "Avval kanalni tasdiqlang." };
  ext = String(ext).toLowerCase();
  if (!EXT.test(ext)) return { ok: false, message: "Faqat MP4, MOV, WEBM yoki MKV video yuklang." };
  if (!Number.isFinite(size) || size <= 0 || size > MAX_VIDEO) return { ok: false, message: "Fayl 50 MB dan oshmasin (Telegram cheklovi). Kattaroq kinolarni Telegram orqali botga yuboring." };
  if (!(await allow(`bfup:${o.c.id}`, 20, 3600))) return { ok: false, message: "Juda ko‘p yuklash. Keyinroq urinib ko‘ring." };
  const path = `${id}/${crypto.randomUUID()}.${ext}`;
  const r = await sb(`/storage/v1/object/upload/sign/movie-uploads/${path}`, { service: true, method: "POST", body: "{}" });
  if (!r.ok) return { ok: false, message: "Yuklash tayyorlanmadi. 0017 SQL ishga tushirilganini tekshiring." };
  const j = (await r.json().catch(() => ({}))) as { url?: string };
  if (!j.url) return { ok: false, message: "Yuklash havolasi olinmadi." };
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
  return { ok: true, message: "", path, url: j.url.startsWith("http") ? j.url : `${base}/storage/v1${j.url}` };
}

export async function finalizeMovie(id: string, path: string, meta: { title: string; code: string; body: string }): Promise<UpState> {
  const o = await own(id); if (!o || o.bot.kind !== "movie" || !o.token) return { ok: false, message: "Bot topilmadi." };
  const cfg = await getConfig(id);
  const drop = () => sb(`/storage/v1/object/movie-uploads/${path}`, { service: true, method: "DELETE" }).catch(() => null);
  if (!cfg.channel_ok || !cfg.movie_channel) return { ok: false, message: "Avval kanalni tasdiqlang." };
  if (!new RegExp(`^${id}/[0-9a-f-]{36}\\.(mp4|mov|webm|mkv)$`).test(path)) return { ok: false, message: "Fayl yo‘li noto‘g‘ri." };
  const title = String(meta.title ?? "").trim().slice(0, 80), body = String(meta.body ?? "").trim().slice(0, 500);
  let code = String(meta.code ?? "").trim().replace(/^#/, "").slice(0, 30);
  if (!title) { await drop(); return { ok: false, message: "Kino nomini yozing." }; }
  if (code && !/^[A-Za-z0-9_-]{1,30}$/.test(code)) { await drop(); return { ok: false, message: "Kod faqat harf, raqam, - va _ bo‘lsin." }; }
  const rows = await sb(`/rest/v1/bf_items?select=code&bot_id=eq.${id}&kind=eq.movie`, { service: true });
  const have = rows.ok ? ((await rows.json()) as { code: string | null }[]) : [];
  if (have.length >= LIMITS.movie) { await drop(); return { ok: false, message: `Ko‘pi bilan ${LIMITS.movie} ta kino.` }; }
  if (!code) { const nums = have.map((x) => Number(x.code)).filter(Number.isFinite); code = String((nums.length ? Math.max(...nums) : 0) + 1); }
  if (have.some((x) => x.code?.toLowerCase() === code.toLowerCase())) { await drop(); return { ok: false, message: "Bu kod band. Boshqa kod yozing." }; }

  const f = await sb(`/storage/v1/object/movie-uploads/${path}`, { service: true });
  if (!f.ok) return { ok: false, message: "Yuklangan fayl topilmadi. Qayta yuklang." };
  const blob = await f.blob();
  if (blob.size > MAX_VIDEO) { await drop(); return { ok: false, message: "Fayl 50 MB dan katta." }; }
  const isMp4 = path.endsWith(".mp4");
  const res = await tgUpload(o.token, isMp4 ? "sendVideo" : "sendDocument", { chat_id: cfg.movie_channel, caption: `🎬 ${title}`.slice(0, 1000), ...(isMp4 ? { supports_streaming: true } : {}) }, { field: isMp4 ? "video" : "document", blob, name: `${code}.${path.split(".").pop()}` });
  await drop();
  const msg = (res.result ?? {}) as { video?: { file_id?: string }; document?: { file_id?: string }; animation?: { file_id?: string } };
  const fid = msg.video?.file_id ?? msg.document?.file_id ?? msg.animation?.file_id;
  if (!res.ok || !fid) { await log(id, "warn", "Kino kanalga yuborilmadi: " + String(res.description ?? "").slice(0, 120)); return { ok: false, message: "Telegram faylni qabul qilmadi. Bot kanalda administrator ekanini va fayl 50 MB dan kichikligini tekshiring." }; }
  const ins = await sb("/rest/v1/bf_items", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, kind: "movie", code, title, body, url: `tgfile:${msg.video?.file_id ? "video" : "doc"}:${fid}` }) });
  if (!ins.ok) return { ok: false, message: ins.status === 409 ? "Bu kod band." : "Saqlanmadi." };
  await log(id, "info", `Kino yuklandi: ${title}`); revalidatePath(`/my-bots/${id}`);
  return { ok: true, message: `✅ «${title}» saqlandi. Kod: ${code}` };
}

// ---------- Bot egasi: Telegram ID saytdan kiritiladi (kod yozish shart emas) ----------
export async function saveOwnerId(id: string, form: FormData) {
  const o = await own(id); if (!o) return;
  if (!(await allow(`bfowner:${o.c.id}`, 15, 600))) return back(id, "Juda ko‘p urinish. Biroz kuting.", true);
  const raw = text(form, "owner_id", 20);
  if (!/^\d{5,15}$/.test(raw)) return back(id, "Telegram ID faqat raqamlardan iborat bo‘lsin (5–15 raqam).", true);
  await patchConfig(id, { owner_chat: Number(raw) });
  await log(id, "info", "Bot egasi ulandi");
  let note = "";
  if (o.token) {
    const r = await tg(o.token, "sendMessage", { chat_id: Number(raw), text: `✅ Siz «${o.bot.name}» botining egasisiz.\n\n/start ni bosing va «🛠 Egasi paneli» orqali botni boshqaring.` });
    if (!r.ok) note = " Eslatma: avval Telegram’da botingizga kirib /start bosing, shunda xabar kela boshlaydi.";
  }
  revalidatePath(`/my-bots/${id}`); return back(id, "Bot egasi saqlandi ✅." + note);
}

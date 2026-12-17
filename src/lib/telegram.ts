import "server-only";
import { sb } from "./supabase";

export type Bot = { id: string; name: string; username: string | null; token: string; webhook_secret: string; admin_chat_id: number | null; is_active: boolean };
type TgReply = { ok: boolean; result?: Record<string, unknown>; description?: string };

// Token faqat serverda ishlatiladi; xato matnlarida hech qachon chiqarilmaydi.
export async function tg(token: string, method: string, body: Record<string, unknown> = {}): Promise<TgReply> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000),
    });
    return (await res.json()) as TgReply;
  } catch {
    return { ok: false, description: "Telegram bilan aloqa yo‘q" };
  }
}

// Fayl yuklash (multipart). Telegram Bot API: 50 MB gacha.
export async function tgUpload(token: string, method: string, fields: Record<string, string | number | boolean>, file: { field: string; blob: Blob; name: string }): Promise<TgReply> {
  try {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, String(v));
    fd.append(file.field, file.blob, file.name);
    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", body: fd, signal: AbortSignal.timeout(55_000) });
    return (await res.json()) as TgReply;
  } catch {
    return { ok: false, description: "Telegram bilan aloqa yo‘q yoki fayl juda katta" };
  }
}

export async function getBots(onlyActive = true): Promise<Bot[]> {
  try {
    const res = await sb(`/rest/v1/telegram_bots?select=*${onlyActive ? "&is_active=eq.true" : ""}&order=created_at`, { service: true });
    return res.ok ? ((await res.json()) as Bot[]) : [];
  } catch { return []; }
}

export const send = (token: string, chat: number | string, text: string) => tg(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true });

// Adminlarga xabar: bazadagi botlar + (bo'lsa) .env dagi eski bot. Hech biri ishlamasa ham asosiy amal to'xtamaydi.
export async function notifyAdmins(text: string) {
  const jobs: Promise<unknown>[] = (await getBots()).filter((b) => b.admin_chat_id).map((b) => send(b.token, b.admin_chat_id!, text));
  const bot = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (bot && chat) jobs.push(send(bot, chat, text));
  await Promise.allSettled(jobs);
}

// "/watch" bilan ulangan chatlarga buyurtma holati haqida xabar.
export async function notifyWatchers(orderId: string, text: string) {
  try {
    const res = await sb(`/rest/v1/order_watchers?select=bot_id,chat_id&order_id=eq.${orderId}`, { service: true });
    if (!res.ok) return;
    const rows = (await res.json()) as { bot_id: string; chat_id: number }[];
    if (!rows.length) return;
    const bots = new Map((await getBots()).map((b) => [b.id, b]));
    await Promise.allSettled(rows.map((r) => (bots.get(r.bot_id) ? send(bots.get(r.bot_id)!.token, r.chat_id, text) : null)));
  } catch { /* xabar yetmasa ham holat o'zgargan */ }
}

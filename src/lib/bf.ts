import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { sb } from "./supabase";
import { tg } from "./telegram";

export type BotConfig = { app_title?: string; app_about?: string; app_contact?: string; not_found?: string; force_channel?: string; owner_chat?: number; movie_mode?: "menu" | "miniapp"; movie_channel?: string; channel_ok?: boolean; channel_title?: string; helpers?: number[]; premium?: string[]; auto_announce?: boolean; flow?: { step: string; when?: string; file?: string; thumb?: string; title?: string; code?: string; field?: string } | null };
export type BfItem = { id: string; bot_id: string; kind: "button" | "movie" | "item"; code: string | null; title: string; body: string; url: string | null; price: string | null; sort: number; thumb?: string | null; genre?: string | null };
export type BfStatus = "pending" | "trial" | "active" | "expired" | "rejected";
export type BfBot = {
  id: string; user_id: string; name: string; kind: string; description: string; username: string | null; status: BfStatus; running: boolean;
  reject_reason: string | null; welcome: string; auto_reply: string; trial_started_at: string | null; trial_ends_at: string | null; paid_until: string | null; created_at: string; deleted_at: string | null;
};
export const BOT_COLS = "id,user_id,name,kind,description,username,status,running,reject_reason,welcome,auto_reply,trial_started_at,trial_ends_at,paid_until,created_at,deleted_at";
export type BfPlan = { id: string; name: string; price: number; days: number; features: string[]; active: boolean; sort: number };
export type BfSettings = { trial_hours: number; max_bots: number; pay_info: string };
export const BF_DEFAULTS: BfSettings = { trial_hours: 168, max_bots: 3, pay_info: "" };

// Hozircha faqat kino bot yaratiladi; boshqalari keyin bosqichma-bosqich qo'shiladi (mavjud botlar ishlayveradi).
// Keyinroq Vercel'da BF_KINDS=movie,miniapp,... deb yoqiladi (kodni o'zgartirmasdan).
export const enabledKinds = () => (process.env.BF_KINDS ? process.env.BF_KINDS.split(",").map((x) => x.trim()) : ["movie"]);
export const KINDS: Record<string, string> = {
  movie: "Kino bot", miniapp: "Mini App bot (Telegram ilovasi)",
  sales: "Savdo boti", shop: "Internet do‘kon boti", orders: "Buyurtma qabul qilish boti", payment: "To‘lov boti",
  support: "Mijozlar bilan aloqa boti", auto: "Avtomatlashtirilgan xizmat boti", ai: "AI chatbot", personal: "Shaxsiy bot", other: "Boshqa turdagi bot",
};
export const STATUS_TEXT: Record<BfStatus, string> = { pending: "Admin tasdig‘i kutilmoqda", trial: "Sinov muddatida", active: "Faol (to‘langan)", expired: "Muddati tugagan", rejected: "Rad etilgan" };
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const TOKEN_RE = /^\d{6,12}:[A-Za-z0-9_-]{30,50}$/;

// --- Token shifrlash (AES-256-GCM). Kalit: BF_ENCRYPTION_KEY, bo'lmasa service-role kalitidan hosil qilinadi.
const key = () => createHash("sha256").update(process.env.BF_ENCRYPTION_KEY || `bf:${process.env.SUPABASE_SERVICE_ROLE_KEY ?? ""}`).digest();
export function encrypt(text: string): string {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}
export function decrypt(b64: string): string | null {
  try {
    const raw = Buffer.from(b64, "base64"), d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8");
  } catch { return null; }
}
export const secretEq = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
export const newSecret = () => randomBytes(24).toString("hex");

// Sinov muddati matni sozlamadan olinadi: 168 soat → "7 kunlik", 36 soat → "36 soatlik"
export const trialText = (h: number) => (h % 24 === 0 ? `${h / 24} kunlik` : `${h} soatlik`);
export async function getSettings(): Promise<BfSettings> {
  try {
    const r = await sb("/rest/v1/site_settings?select=value&key=eq.bf&scope=eq.published", { service: true });
    const [row] = r.ok ? ((await r.json()) as { value: Partial<BfSettings> }[]) : [];
    const v = row?.value ?? {};
    return { trial_hours: clamp(v.trial_hours, 1, 720, 24), max_bots: clamp(v.max_bots, 1, 50, 3), pay_info: String(v.pay_info ?? "").slice(0, 1000) };
  } catch { return BF_DEFAULTS; }
}
const clamp = (n: unknown, a: number, b: number, d: number) => { const x = Number(n); return Number.isFinite(x) ? Math.min(b, Math.max(a, Math.round(x))) : d; };

export async function getConfig(botId: string): Promise<BotConfig> {
  try {
    const r = await sb(`/rest/v1/site_settings?select=value&key=eq.bfc_${botId}&scope=eq.published`, { service: true });
    const [row] = r.ok ? ((await r.json()) as { value: BotConfig }[]) : [];
    return row?.value ?? {};
  } catch { return {}; }
}

export async function patchConfig(botId: string, patch: Partial<BotConfig>) {
  // Atomik birlashtirish (bir vaqtda kelgan xabarlar bir-birining holatini buzmasin)
  const r = await sb("/rest/v1/rpc/bf_cfg_patch", { service: true, method: "POST", body: JSON.stringify({ p_key: `bfc_${botId}`, p_patch: patch }) }).catch(() => null);
  if (r?.ok) return r;
  const next = { ...(await getConfig(botId)), ...patch };
  return sb("/rest/v1/site_settings?on_conflict=key,scope", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: `bfc_${botId}`, scope: "published", value: next, updated_at: new Date().toISOString() }) });
}
// Egasini bot bilan bog'lash kodi (botga /owner KOD yoziladi)
export const ownerCode = (secret: string) => createHash("sha256").update(`owner:${secret}`).digest("hex").slice(0, 8).toUpperCase();
export const CHANNEL_RE = /^@[A-Za-z0-9_]{4,32}$/;
// Majburiy obuna kanallari: "@a, @b, @c" (ko'pi bilan 3 ta)
export const parseChannels = (v: string | undefined) => (v ?? "").split(/[\s,;]+/).map((x) => x.replace(/^https?:\/\/t\.me\//, "@").replace(/\/.*$/, "")).filter((x) => CHANNEL_RE.test(x)).slice(0, 3);
export const WATERMARK = "⚡ VITRINO.UZ";

export async function getToken(botId: string): Promise<string | null> {
  const r = await sb(`/rest/v1/bf_bots?select=token_enc&id=eq.${botId}`, { service: true });
  const [row] = r.ok ? ((await r.json()) as { token_enc: string }[]) : [];
  return row ? decrypt(row.token_enc) : null;
}

export async function log(botId: string, level: "info" | "warn" | "error" | "msg", message: string) {
  await sb("/rest/v1/bf_logs", { service: true, method: "POST", body: JSON.stringify({ bot_id: botId, level, message: message.slice(0, 300) }) }).catch(() => null);
}
export async function notify(userId: string, title: string, body = "", link = "/my-bots") {
  await sb("/rest/v1/bf_notifications", { service: true, method: "POST", body: JSON.stringify({ user_id: userId, title, body: body.slice(0, 300), link }) }).catch(() => null);
}
export async function audit(actor: string | null, action: string, entityId: string) {
  await sb("/rest/v1/audit_logs", { service: true, method: "POST", body: JSON.stringify({ actor_id: actor, action, entity: "bot_factory", entity_id: entityId }) }).catch(() => null);
}

// --- Haqiqiy Telegram webhook: faqat shu orqali "ishlayotgan" bot hisoblanadi
const hookUrl = (id: string) => `${(process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "")}/api/bf/${id}`;
export const miniAppUrl = (id: string) => `${(process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/+$/, "")}/tg/${id}`;
// Chat pastidagi menyu tugmasi: Mini App botlar va "Mini App rejimi"dagi kino botlar uchun ilovani ochadi
export async function applyMenu(bot: { id: string; kind?: string }, token: string) {
  if (bot.kind === "movie") await tg(token, "setMyCommands", { commands: [{ command: "start", description: "🏠 Bosh menyu" }, { command: "id", description: "🆔 Telegram IDni bilish" }] }).catch(() => null);
  const app = bot.kind === "miniapp" || (bot.kind === "movie" && (await getConfig(bot.id)).movie_mode === "miniapp");
  return tg(token, "setChatMenuButton", { menu_button: app ? { type: "web_app", text: "Ochish", web_app: { url: miniAppUrl(bot.id) } } : { type: "default" } });
}
export async function hookOn(bot: { id: string; kind?: string }, token: string, secret: string) {
  const r = await tg(token, "setWebhook", { url: hookUrl(bot.id), secret_token: secret, allowed_updates: ["message"], drop_pending_updates: true });
  if (r.ok) await applyMenu(bot, token);
  return r;
}
export const hookOff = async (token: string) => { const r = await tg(token, "deleteWebhook", { drop_pending_updates: true }); await tg(token, "setChatMenuButton", { menu_button: { type: "default" } }); return r; };

export const isLive = (b: Pick<BfBot, "status" | "trial_ends_at" | "paid_until" | "deleted_at">, now = Date.now()) =>
  !b.deleted_at && ((b.status === "trial" && !!b.trial_ends_at && new Date(b.trial_ends_at).getTime() > now) || (b.status === "active" && !!b.paid_until && new Date(b.paid_until).getTime() > now));

// Muddati tugagan botlarni to'xtatadi (webhook o'chadi), tugashiga <3 soat qolganlarga ogohlantirish yuboradi.
// Cron shart emas: panel, dashboard va webhook ochilganda chaqiriladi.
export async function enforceExpiry(userId?: string) {
  const nowIso = new Date().toISOString();
  const scope = userId ? `&user_id=eq.${userId}` : "";
  const r = await sb(`/rest/v1/bf_bots?select=id,user_id,name,status,trial_ends_at,paid_until,warned_at,token_enc,running&deleted_at=is.null&status=in.(trial,active)${scope}`, { service: true });
  if (!r.ok) return;
  const rows = (await r.json()) as { id: string; user_id: string; name: string; status: BfStatus; trial_ends_at: string | null; paid_until: string | null; warned_at: string | null; token_enc: string }[];
  for (const b of rows) {
    const end = new Date((b.status === "trial" ? b.trial_ends_at : b.paid_until) ?? 0).getTime();
    if (end <= Date.now()) {
      await sb(`/rest/v1/bf_bots?id=eq.${b.id}&status=in.(trial,active)`, { service: true, method: "PATCH", body: JSON.stringify({ status: "expired", running: false }) });
      const t = decrypt(b.token_enc); if (t) await hookOff(t);
      await log(b.id, "warn", b.status === "trial" ? "Sinov muddati tugadi, bot to‘xtatildi" : "Obuna muddati tugadi, bot to‘xtatildi");
      await notify(b.user_id, `«${b.name}»: ${b.status === "trial" ? "sinov muddati" : "obuna muddati"} tugadi`, "Bot to‘xtatildi. Davom ettirish uchun tarif tanlab to‘lov qiling.", `/my-bots/${b.id}`);
    } else if (end - Date.now() < 3 * 3600_000 && !b.warned_at) {
      await sb(`/rest/v1/bf_bots?id=eq.${b.id}`, { service: true, method: "PATCH", body: JSON.stringify({ warned_at: nowIso }) });
      await notify(b.user_id, `«${b.name}»: muddat tugashiga 3 soatdan kam qoldi`, "To‘xtab qolmasligi uchun oldindan to‘lov qiling.", `/my-bots/${b.id}`);
    }
  }
}

export function leftText(iso: string | null): string {
  if (!iso) return "—";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "tugagan";
  const d = Math.floor(ms / 86400_000), h = Math.floor((ms % 86400_000) / 3600_000), m = Math.floor((ms % 3600_000) / 60_000);
  return `${d ? d + " kun " : ""}${h} soat ${m} daqiqa qoldi`;
}
export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleString("uz-UZ", { timeZone: "Asia/Tashkent", dateStyle: "medium", timeStyle: "short" }) : "—");
export const money = (n: number) => `${n.toLocaleString("ru-RU")} so‘m`;

export type MovieStats = { total: number; d1: number; d7: number; top: { code: string; n: number }[] };
export async function movieStats(botId: string): Promise<MovieStats> {
  const r = await sb("/rest/v1/rpc/bf_movie_stats", { service: true, method: "POST", body: JSON.stringify({ p_bot: botId }) }).catch(() => null);
  const j = r?.ok ? ((await r.json().catch(() => null)) as Partial<MovieStats> | null) : null;
  return { total: Number(j?.total ?? 0), d1: Number(j?.d1 ?? 0), d7: Number(j?.d7 ?? 0), top: Array.isArray(j?.top) ? j!.top.map((x) => ({ code: String(x.code), n: Number(x.n) })) : [] };
}

// Obunachilarga ommaviy xabar (300 tagacha). Yetib bormagan (bloklagan) foydalanuvchilar belgilanadi.
export async function sendBroadcast(botId: string, token: string, text: string, except?: number) {
  const sr = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${botId}&blocked=eq.false&limit=300`, { service: true });
  const ids = sr.ok ? ((await sr.json()) as { chat_id: number }[]).map((x) => x.chat_id).filter((c) => c !== except) : [];
  let okN = 0;
  for (let i = 0; i < ids.length; i += 25) {
    const rs = await Promise.all(ids.slice(i, i + 25).map((c) => tg(token, "sendMessage", { chat_id: c, text })));
    okN += rs.filter((x) => x.ok).length;
    await Promise.all(rs.map((x, j) => (!x.ok ? sb(`/rest/v1/bf_subscribers?bot_id=eq.${botId}&chat_id=eq.${ids[i + j]}`, { service: true, method: "PATCH", body: JSON.stringify({ blocked: true }) }) : null)));
  }
  return { ok: okN, total: ids.length };
}
// Vaqti kelgan rejalashtirilgan xabarlarni yuboradi. Har bir xabar atomik "egallanadi" — ikki marta ketmaydi.
export async function runDue(botId: string, token: string) {
  const r = await sb(`/rest/v1/bf_sched?select=id,text&bot_id=eq.${botId}&done=eq.false&send_at=lte.${encodeURIComponent(new Date().toISOString())}&order=send_at.asc&limit=3`, { service: true }).catch(() => null);
  const due = r?.ok ? ((await r.json().catch(() => [])) as { id: string; text: string }[]) : [];
  let n = 0;
  for (const d of due) {
    const c = await sb(`/rest/v1/bf_sched?id=eq.${d.id}&done=eq.false`, { service: true, method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ done: true }) }).catch(() => null);
    const got = c?.ok ? ((await c.json().catch(() => [])) as unknown[]) : [];
    if (!got.length) continue;
    await sendBroadcast(botId, token, d.text); n++;
  }
  return n;
}

// ===== Kino bot: e'lon, so'rovlar, janrlar =====
export const GENRES = ["Jangari", "Komediya", "Drama", "Qo‘rqinchli", "Fantastika", "Multfilm", "Melodrama", "Triller", "Serial", "Tarixiy", "Sarguzasht", "Hujjatli"];
const escH = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// Yangi kino e'loni: muqova (bo'lsa) + sarlavha + "Ko'rish" tugmasi. Muqova yuborilmasa oddiy xabar ketadi.
export async function announceMovie(botId: string, token: string, uname: string | null, m: { code: string; title: string; body?: string | null; thumb?: string | null; genre?: string | null }, except?: number) {
  const cap = `🆕 <b>Yangi kino!</b>\n\n🎬 <b>${escH(m.title)}</b>${m.genre ? `\n🏷 ${escH(m.genre)}` : ""}${m.body ? `\n\n<i>${escH(m.body.slice(0, 250))}</i>` : ""}\n\n🔑 Kod: <code>${escH(m.code)}</code>`;
  const markup = uname ? { reply_markup: { inline_keyboard: [[{ text: "▶ Ko‘rish", url: `https://t.me/${uname}?start=k${m.code}` }]] } } : {};
  const sr = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${botId}&blocked=eq.false&limit=300`, { service: true });
  const ids = sr.ok ? ((await sr.json()) as { chat_id: number }[]).map((x) => x.chat_id).filter((c) => c !== except) : [];
  let okN = 0;
  for (let i = 0; i < ids.length; i += 25) {
    const rs = await Promise.all(ids.slice(i, i + 25).map(async (c) => {
      if (m.thumb) { const r = await tg(token, "sendPhoto", { chat_id: c, photo: m.thumb, caption: cap, parse_mode: "HTML", ...markup }); if (r.ok) return r; }
      return tg(token, "sendMessage", { chat_id: c, text: cap, parse_mode: "HTML", ...markup });
    }));
    okN += rs.filter((x) => x.ok).length;
    await Promise.all(rs.map((x, j) => (!x.ok ? sb(`/rest/v1/bf_subscribers?bot_id=eq.${botId}&chat_id=eq.${ids[i + j]}`, { service: true, method: "PATCH", body: JSON.stringify({ blocked: true }) }) : null)));
  }
  return { ok: okN, total: ids.length };
}

// Kino so'ragan foydalanuvchilarga: so'ragan kino qo'shilganda xabar (nom/kod mos kelsa). Har so'rov bir marta.
export async function notifyRequesters(botId: string, token: string, uname: string | null, m: { code: string; title: string }) {
  const r = await sb(`/rest/v1/bf_requests?select=id,chat_id,text&bot_id=eq.${botId}&sent_at=not.is.null&notified_at=is.null&limit=200`, { service: true }).catch(() => null);
  const rows = r?.ok ? ((await r.json().catch(() => [])) as { id: number; chat_id: number; text: string }[]) : [];
  const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const nt = norm(m.title), hay = `${nt} ${m.code.toLowerCase()}`;
  let n = 0;
  for (const row of rows) {
    const q = norm(row.text);
    if (n >= 50 || q.length < 3 || !(hay.includes(q) || (nt.length >= 3 && q.includes(nt)))) continue;
    const claim = await sb(`/rest/v1/bf_requests?id=eq.${row.id}&notified_at=is.null`, { service: true, method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ notified_at: new Date().toISOString() }) }).catch(() => null);
    if (!claim?.ok || !((await claim.json().catch(() => [])) as unknown[]).length) continue;
    n++;
    await tg(token, "sendMessage", { chat_id: row.chat_id, text: `🎉 Siz so‘ragan kino qo‘shildi!\n\n🎬 ${m.title}\n🔑 Kod: ${m.code}`, ...(uname ? { reply_markup: { inline_keyboard: [[{ text: "▶ Ko‘rish", url: `https://t.me/${uname}?start=k${m.code}` }]] } } : {}) });
  }
  return n;
}

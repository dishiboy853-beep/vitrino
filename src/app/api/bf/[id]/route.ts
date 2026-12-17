import { NextResponse } from "next/server";
import { allow } from "@/lib/auth";
import { CHANNEL_RE, WATERMARK, ownerCode, patchConfig, UUID, decrypt, enforceExpiry, getConfig, hookOff, isLive, log, miniAppUrl, secretEq, type BfBot, type BfItem, type BotConfig } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { tg } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Mijoz botlari uchun haqiqiy Telegram webhook. Har bir bot o'z maxfiy kaliti bilan tekshiriladi.
const listText = (items: { kind: string; code: string | null; title: string }[]) => {
  const movies = items.filter((x) => x.kind === "movie");
  return movies.length ? "🎬 Kinolar (kodini yuboring):\n" + movies.slice(0, 60).map((m) => `${m.code ?? "•"} — ${m.title}`).join("\n") : "Hozircha kinolar qo‘shilmagan.";
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  const r = await sb(`/rest/v1/bf_bots?select=id,user_id,name,kind,status,running,welcome,auto_reply,trial_ends_at,paid_until,deleted_at,token_enc,webhook_secret&id=eq.${id}`, { service: true });
  const [bot] = r.ok ? ((await r.json()) as (BfBot & { token_enc: string; webhook_secret: string })[]) : [];
  if (!bot || !secretEq(req.headers.get("x-telegram-bot-api-secret-token") ?? "", bot.webhook_secret)) return new NextResponse(null, { status: 403 });
  const token = decrypt(bot.token_enc);
  if (!token) return NextResponse.json({ ok: false });
  if (!bot.running || !isLive(bot)) {
    // Muddat tugagan yoki to'xtatilgan bot: webhook o'chiriladi va holat yangilanadi.
    await hookOff(token); await enforceExpiry(bot.user_id);
    return NextResponse.json({ ok: true });
  }
  if (!(await allow(`bfhook:${id}`, 240, 60))) return NextResponse.json({ ok: true });
  const cfg: BotConfig = await getConfig(id);
  type Media = { file_id: string };
  let upd: { message?: { chat?: { id?: number; type?: string }; from?: { id?: number; first_name?: string; username?: string }; text?: string; caption?: string; reply_to_message?: { text?: string }; video?: Media; document?: Media; animation?: Media } };
  try { upd = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const m0 = upd.message, chat = m0?.chat?.id, t = (m0?.text ?? "").trim().slice(0, 200);
  const media = m0?.video ? `video:${m0.video.file_id}` : m0?.animation ? `doc:${m0.animation.file_id}` : m0?.document ? `doc:${m0.document.file_id}` : null;
  if (!chat || m0?.chat?.type !== "private" || (!t && !media)) return NextResponse.json({ ok: true });
  // Obunachini eslab qolamiz (ommaviy xabar uchun). Jadval bo'lmasa jim o'tib ketadi.
  const from = upd.message?.from;
  const who = `${from?.first_name ?? "Foydalanuvchi"}${from?.username ? ` (@${from.username})` : ""}`;
  if (cfg.owner_chat && cfg.owner_chat !== chat) {
    const ex = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${id}&chat_id=eq.${chat}`, { service: true }).catch(() => null);
    const known = ex?.ok ? ((await ex.json().catch(() => [])) as unknown[]).length > 0 : true;
    if (!known) await tg(token, "sendMessage", { chat_id: cfg.owner_chat, text: `🆕 Yangi obunachi: ${who}` });
  }
  await sb("/rest/v1/bf_subscribers?on_conflict=bot_id,chat_id", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ bot_id: id, chat_id: chat, first_name: from?.first_name?.slice(0, 100) ?? null, username: from?.username?.slice(0, 64) ?? null, blocked: false, last_seen: new Date().toISOString() }) }).catch(() => null);

  const ir = await sb(`/rest/v1/bf_items?select=kind,code,title,body,url&bot_id=eq.${id}&order=sort.asc,created_at.asc&limit=400`, { service: true });
  const items = ir.ok ? ((await ir.json()) as Pick<BfItem, "kind" | "code" | "title" | "body" | "url">[]) : [];
  const isMovie = bot.kind === "movie", miniMode = isMovie && cfg.movie_mode === "miniapp";
  const own = items.filter((x) => x.kind === "button");
  // Kino botda tayyor tugmalar: ro'yxat va yordam (Mini App rejimida ilova tugmasi ham)
  const builtin = isMovie ? [{ kind: "button", code: null, title: "🎬 Kinolar ro‘yxati", body: "", url: null }, { kind: "button", code: null, title: "🆕 Yangi kinolar", body: "", url: null }, { kind: "button", code: null, title: "🎲 Tasodifiy kino", body: "", url: null }, { kind: "button", code: null, title: "ℹ️ Qanday ishlaydi", body: "Kino kodini yuboring (masalan 12) yoki nomini yozing — bot kinoni yuboradi.", url: null }] : [];
  const buttons = [...builtin, ...own] as typeof own;
  const rows: { text: string }[][] = [];
  buttons.forEach((b, i) => { if (i % 2 === 0) rows.push([]); rows[rows.length - 1].push({ text: b.title }); });
  const keyboard = rows.length ? { keyboard: rows, resize_keyboard: true } : undefined;
  const say = async (text: string, markup?: Record<string, unknown>) => {
    const res = await tg(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : keyboard ? { reply_markup: keyboard } : {}) });
    await log(id, res.ok ? "msg" : "error", res.ok ? "xabar" : "Javob yuborilmadi");
  };
  const appBtn = bot.kind === "miniapp" || miniMode ? { inline_keyboard: [[{ text: "📱 Ilovani ochish", web_app: { url: miniAppUrl(id) } }]] } : undefined;
  const lower = t.toLowerCase();

  // Egasini ulash: botga /owner KOD (kod bot sahifasida ko'rinadi). Keyin egasi video yuborsa, kino botda saqlanadi.
  const om = t.match(/^\/owner(?:@\w+)?\s+([A-Za-z0-9]{8})$/i);
  if (om) {
    const ok = om[1].toUpperCase() === ownerCode(bot.webhook_secret);
    if (ok) await patchConfig(id, { owner_chat: chat });
    await say(ok ? "✅ Siz bot egasi sifatida ulandingiz. Endi kino videosini (sarlavhaga «kod | nom | tavsif» yozib) shu yerga yuboring — bot uni saqlaydi." : "❌ Kod noto‘g‘ri.");
    return NextResponse.json({ ok: true });
  }
  if (cfg.owner_chat === chat && t) {
    // Egasi forward qilingan xabarga reply qilsa, javob foydalanuvchiga ketadi
    const rid = m0?.reply_to_message?.text?.match(/#id(\d{1,15})\s*$/);
    if (rid) {
      const sent = await tg(token, "sendMessage", { chat_id: Number(rid[1]), text: t });
      await tg(token, "sendMessage", { chat_id: chat, text: sent.ok ? "✅ Javob yuborildi." : "❌ Yuborilmadi (foydalanuvchi botni to‘xtatgan bo‘lishi mumkin)." });
      return NextResponse.json({ ok: true });
    }
    if (/^\/stats(@\w+)?$/i.test(t)) {
      const sr = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${id}&limit=5000`, { service: true });
      const n = sr.ok ? ((await sr.json()) as unknown[]).length : 0;
      await tg(token, "sendMessage", { chat_id: chat, text: `📊 ${bot.name}\nObunachilar: ${n}\nSizga kelgan xabarlarga reply qilib javob bering.` });
      return NextResponse.json({ ok: true });
    }
  }
  if (media && cfg.owner_chat === chat && bot.kind === "movie") {
    if (!cfg.channel_ok) { await say("Avval saytda kino kanalini ulang va botning kanalda administrator ekanini tasdiqlang. Shundan keyin video yuborishingiz mumkin."); return NextResponse.json({ ok: true }); }
    const cnt = items.filter((x) => x.kind === "movie");
    if (cnt.length >= 300) { await say("Kinolar chegarasi (300) to‘ldi."); return NextResponse.json({ ok: true }); }
    const [c1, c2, c3] = (m0?.caption ?? "").split("|").map((x) => x.trim());
    const nums = cnt.map((x) => Number(x.code)).filter(Number.isFinite);
    const hasCode = c2 !== undefined && /^[A-Za-z0-9_-]{1,30}$/.test(c1);
    const code = hasCode ? c1 : String((nums.length ? Math.max(...nums) : 0) + 1), title = (hasCode ? c2 : c1) || `Kino ${code}`;
    const ins = await sb("/rest/v1/bf_items", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, kind: "movie", code, title: title.slice(0, 80), body: (hasCode ? c3 : c2 ?? "")?.slice(0, 500) ?? "", url: `tgfile:${media}` }) });
    await say(ins.ok ? `✅ Saqlandi. Kod: ${code} — ${title}` : ins.status === 409 ? "❌ Bu kod band." : "❌ Saqlanmadi.");
    return NextResponse.json({ ok: true });
  }
  if (!t) return NextResponse.json({ ok: true });

  const sp = t.match(/^\/start(?:@\w+)?\s+k([A-Za-z0-9_-]{1,30})$/i);
  const deliverCode = sp ? sp[1].toLowerCase() : null;
  if (!deliverCode && /^\/start(\s|@|$)/i.test(t)) { await say(`${bot.welcome}\n\n${WATERMARK}`, keyboard); if (appBtn) await say("Ilovani ochish uchun tugmani bosing 👇", appBtn); return NextResponse.json({ ok: true }); }
  if (isMovie && lower === "🎬 kinolar ro‘yxati") { await say(listText(items)); return NextResponse.json({ ok: true }); }
  if (isMovie && lower === "🆕 yangi kinolar") {
    const nw = items.filter((x) => x.kind === "movie").slice(-10).reverse();
    await say(nw.length ? "🆕 Yangi kinolar (kodini yuboring):\n" + nw.map((m) => `${m.code ?? "•"} — ${m.title}`).join("\n") : "Hozircha kinolar qo‘shilmagan.");
    return NextResponse.json({ ok: true });
  }
  const btn = deliverCode || lower === "🎲 tasodifiy kino" ? undefined : buttons.find((b) => b.title.toLowerCase() === lower);
  if (btn) { await say(btn.body || btn.title); return NextResponse.json({ ok: true }); }
  if (appBtn && /^\/app(\s|@|$)/i.test(t)) { await say("Ilovani ochish uchun tugmani bosing 👇", appBtn); return NextResponse.json({ ok: true }); }

  if (isMovie) {
    const movies = items.filter((x) => x.kind === "movie");
    if (/^\/(list|kinolar)(\s|@|$)/i.test(t)) { await say(listText(items)); return NextResponse.json({ ok: true }); }
    const rnd = lower === "🎲 tasodifiy kino" ? movies[Math.floor(Math.random() * movies.length)] : undefined;
    if (lower === "🎲 tasodifiy kino" && !rnd) { await say("Hozircha kinolar qo‘shilmagan."); return NextResponse.json({ ok: true }); }
    const q = rnd?.code?.toLowerCase() ?? deliverCode ?? lower.replace(/^#/, "");
    const byTitle = q.length >= 3 ? movies.filter((x) => x.title.toLowerCase().includes(q)) : [];
    const exact = movies.find((x) => x.code?.toLowerCase() === q) ?? rnd;
    if (!exact && byTitle.length > 1) { await say("🔎 Bir nechta kino topildi. Kodini yuboring:\n" + byTitle.slice(0, 15).map((x) => `${x.code ?? "•"} — ${x.title}`).join("\n")); return NextResponse.json({ ok: true }); }
    const m = exact ?? byTitle[0];
    if (m && cfg.force_channel && CHANNEL_RE.test(cfg.force_channel) && m0?.from?.id) {
      const cm = await tg(token, "getChatMember", { chat_id: cfg.force_channel, user_id: m0.from.id });
      const st = cm.ok ? String((cm.result as { status?: string } | undefined)?.status) : "";
      if (!cm.ok) await log(id, "warn", "Majburiy obuna tekshirilmadi: bot kanalda admin emas");
      else if (!["creator", "administrator", "member", "restricted"].includes(st)) {
        await say(`🔒 Kinoni ko‘rish uchun avval kanalimizga a‘zo bo‘ling, so‘ng kodni qayta yuboring.`, { inline_keyboard: [[{ text: "📢 Kanalga o‘tish", url: `https://t.me/${cfg.force_channel.slice(1)}` }]] });
        return NextResponse.json({ ok: true });
      }
    }
    if (m) {
      await log(id, "msg", `kino:${m.code ?? m.title}`);
      const fm = m.url?.match(/^tgfile:(video|doc):(.+)$/);
      if (fm) {
        const cap = `🎬 ${m.title}${m.body ? `\n\n${m.body}` : ""}`.slice(0, 1000);
        const r1 = fm[1] === "video" ? await tg(token, "sendVideo", { chat_id: chat, video: fm[2], caption: cap, ...(keyboard ? { reply_markup: keyboard } : {}) }) : await tg(token, "sendDocument", { chat_id: chat, document: fm[2], caption: cap, ...(keyboard ? { reply_markup: keyboard } : {}) });
        if (!r1.ok) await say(`🎬 ${m.title}\n\nFayl yuborilmadi.`);
        return NextResponse.json({ ok: true });
      }
      const tm = m.url?.match(/^https:\/\/t\.me\/(?:c\/(\d+)|([A-Za-z0-9_]{4,}))\/(\d+)/);
      let sent = false;
      if (tm) {
        const from = tm[1] ? `-100${tm[1]}` : `@${tm[2]}`;
        sent = (await tg(token, "copyMessage", { chat_id: chat, from_chat_id: from, message_id: Number(tm[3]), ...(keyboard ? { reply_markup: keyboard } : {}) })).ok;
        if (!sent) await log(id, "warn", "Kinoni nusxalab bo‘lmadi: bot kanalda admin emas yoki havola noto‘g‘ri");
      }
      if (!sent) await say(`🎬 ${m.title}${m.code ? ` (kod: ${m.code})` : ""}${m.body ? `\n\n${m.body}` : ""}${m.url ? `\n\n${m.url}` : ""}`);
      return NextResponse.json({ ok: true });
    }
    await say(cfg.not_found || "Bunday kino topilmadi 😕 Kodni tekshiring yoki «🎬 Kinolar ro‘yxati» tugmasini bosing.");
    return NextResponse.json({ ok: true });
  }
  await say(bot.auto_reply || bot.welcome);
  if (cfg.owner_chat && cfg.owner_chat !== chat && (await allow(`bffwd:${id}:${chat}`, 20, 3600))) {
    await tg(token, "sendMessage", { chat_id: cfg.owner_chat, text: `📩 ${who}\n\n${t}\n\n↩️ Javob berish uchun shu xabarga reply qiling.\n#id${chat}`.slice(0, 4000) });
  }
  return NextResponse.json({ ok: true });
}

import { after, NextResponse } from "next/server";
import { allow } from "@/lib/auth";
import { CHANNEL_RE, broadcast, runScheduled, topRated, movieStats, parseChannels, WATERMARK, ownerCode, patchConfig, UUID, decrypt, enforceExpiry, getConfig, hookOff, isLive, log, miniAppUrl, secretEq, type BfBot, type BfItem, type BotConfig } from "@/lib/bf";
import { fmtTashkent, parseSchedule } from "@/lib/bf-schedule";
import { sb } from "@/lib/supabase";
import { tg } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Mijoz botlari uchun haqiqiy Telegram webhook. Har bir bot o'z maxfiy kaliti bilan tekshiriladi.
const B = { panel: "🛠 Egasi paneli", add: "➕ Kino qo‘shish", list: "📋 Kinolarim", stat: "📊 Statistika", bc: "📢 Xabar yuborish", chan: "📺 Kanalni ulash", user: "👤 Foydalanuvchi ko‘rinishi", cancel: "❌ Bekor qilish", auto: "🔢 Avtomatik kod", skip: "⏭ O‘tkazib yuborish", helpers: "👥 Yordamchilar", force: "🔒 Majburiy obuna", favs: "⭐ Sevimlilarim", cont: "▶️ Davom ettirish", sched: "⏰ Rejalashtirish", covers: "🖼 Muqovalarni yangilash" };
const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const listText = (items: { kind: string; code: string | null; title: string }[]) => {
  const movies = items.filter((x) => x.kind === "movie");
  return movies.length ? "🎬 Kinolar (kodini yuboring):\n" + movies.slice(0, 60).map((m) => `${m.code ?? "•"} — ${m.title}`).join("\n") : "Hozircha kinolar qo‘shilmagan.";
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  const r = await sb(`/rest/v1/bf_bots?select=id,user_id,name,kind,username,status,running,welcome,auto_reply,trial_ends_at,paid_until,deleted_at,token_enc,webhook_secret&id=eq.${id}`, { service: true });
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
  type Media = { file_id: string; thumbnail?: { file_id?: string }; thumb?: { file_id?: string } };
  let upd: { message?: { chat?: { id?: number; type?: string }; from?: { id?: number; first_name?: string; username?: string }; text?: string; caption?: string; reply_to_message?: { text?: string }; video?: Media; document?: Media; animation?: Media } };
  try { upd = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const m0 = upd.message, chat = m0?.chat?.id, t = (m0?.text ?? "").trim().slice(0, 1000);
  const media = m0?.video ? `video:${m0.video.file_id}` : m0?.animation ? `doc:${m0.animation.file_id}` : m0?.document ? `doc:${m0.document.file_id}` : null;
  const mm = m0?.video ?? m0?.animation ?? m0?.document;
  const mthumb = mm ? (mm.thumbnail?.file_id ?? mm.thumb?.file_id ?? null) : null; // Telegram video muqovasi (kichik rasm)
  if (!chat || m0?.chat?.type !== "private" || (!t && !media)) return NextResponse.json({ ok: true });
  if (bot.kind === "movie") after(() => runScheduled(id, token));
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

  const ir = await sb(`/rest/v1/bf_items?select=id,kind,code,title,body,url,thumb&bot_id=eq.${id}&order=sort.asc,created_at.asc&limit=400`, { service: true });
  const items = ir.ok ? ((await ir.json()) as Pick<BfItem, "id" | "kind" | "code" | "title" | "body" | "url" | "thumb">[]) : [];
  const isMovie = bot.kind === "movie", miniMode = isMovie && cfg.movie_mode === "miniapp";
  const own = items.filter((x) => x.kind === "button");
  // Kino botda tayyor tugmalar: ro'yxat va yordam (Mini App rejimida ilova tugmasi ham)
  const builtin = isMovie ? [{ kind: "button", code: null, title: "🎬 Kinolar ro‘yxati", body: "", url: null }, { kind: "button", code: null, title: "🆕 Yangi kinolar", body: "", url: null }, { kind: "button", code: null, title: "🎲 Tasodifiy kino", body: "", url: null }, { kind: "button", code: null, title: B.favs, body: "", url: null }, { kind: "button", code: null, title: B.cont, body: "", url: null }, { kind: "button", code: null, title: "ℹ️ Qanday ishlaydi", body: "Kino kodini yuboring (masalan 12) yoki nomini yozing — bot kinoni yuboradi.", url: null }] : [];
  const buttons = [...builtin, ...own] as typeof own;
  const rows: { text: string }[][] = [];
  buttons.forEach((b, i) => { if (i % 2 === 0) rows.push([]); rows[rows.length - 1].push({ text: b.title }); });
  const isMain = cfg.owner_chat === chat, isStaff = isMain || (cfg.helpers ?? []).includes(chat);
  if (isMovie && isStaff) rows.push([{ text: B.panel }]);
  const keyboard = rows.length ? { keyboard: rows, resize_keyboard: true, is_persistent: true, input_field_placeholder: isMovie ? "🔎 Kino kodi yoki nomini yozing…" : "Xabar yozing…" } : undefined;
  const say = async (text: string, markup?: Record<string, unknown>) => {
    const res = await tg(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : keyboard ? { reply_markup: keyboard } : {}) });
    await log(id, res.ok ? "msg" : "error", res.ok ? "xabar" : "Javob yuborilmadi");
  };
  const appBtn = bot.kind === "miniapp" || miniMode ? { inline_keyboard: [[{ text: "📱 Ilovani ochish", web_app: { url: miniAppUrl(id) } }]] } : undefined;

  // ===== Egasi paneli (kino botda hamma narsa botning o'zidan) =====
  const kb = (r: string[][]) => ({ keyboard: r.map((x) => x.map((text) => ({ text }))), resize_keyboard: true });
  const PANEL = kb([[B.add, B.list], [B.stat, ...(isMain ? [B.bc] : [])], [B.chan, B.force], [B.covers], ...(isMain ? [[B.helpers, B.sched], [B.user]] : [[B.user]])]);
  const nextCode = () => { const n = items.filter((x) => x.kind === "movie").map((x) => Number(x.code)).filter(Number.isFinite); return String((n.length ? Math.max(...n) : 0) + 1); };
  const clearFlow = () => patchConfig(id, { flow: null });
  const saveMovie = async (file: string, title: string, code: string, desc: string, thumb?: string | null) => {
    if (items.filter((x) => x.kind === "movie").length >= 300) return "❌ Kinolar chegarasi (300) to‘ldi.";
    // Muqova ustuni (thumb) hali yo'q bo'lsa, kino baribir saqlanadi (muqovasiz)
    const put = (withThumb: boolean) => sb("/rest/v1/bf_items", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, kind: "movie", code, title: title.slice(0, 80), body: desc.slice(0, 500), url: `tgfile:${file}`, ...(withThumb && thumb ? { thumb: thumb.slice(0, 200) } : {}) }) });
    let ins = await put(true);
    if (!ins.ok && ins.status !== 409 && thumb) ins = await put(false);
    if (ins.ok) return `✅ Saqlandi!\n\n🎬 ${title}\n🔑 Kod: ${code}\n\nFoydalanuvchi botga «${code}» deb yozsa, kino yuboriladi. Sinab ko‘ring 👆\n\nYana qo‘shish uchun videoni yuboring.`;
    return ins.status === 409 ? "❌ Bu kod band. Boshqa kod yozing." : "❌ Saqlanmadi. Qayta urinib ko‘ring.";
  };
  const ownerPanel = async (): Promise<boolean> => {
    const flow = cfg.flow ?? null;
    if (t === B.cancel || /^\/cancel(@\w+)?$/i.test(t)) { await clearFlow(); await say("Bekor qilindi. Kerakli bo‘limni tanlang 👇", PANEL); return true; }
    // --- o'chirish: ro'yxatdagi tugma -> tasdiq -> o'chirish (faqat egasi/yordamchi) ---
    const sd = t.match(/^\/start(?:@\w+)?\s+([dx])([A-Za-z0-9_-]{1,30})$/i);
    if (sd) {
      const mv = items.find((x) => x.kind === "movie" && x.code?.toLowerCase() === sd[2].toLowerCase());
      if (!mv) { await say("Bu kino topilmadi (allaqachon o‘chirilgan bo‘lishi mumkin).", PANEL); return true; }
      if (sd[1].toLowerCase() === "d") { await say(`🗑 «${mv.title}» (kod: ${mv.code}) o‘chirilsinmi?\n\nBekor qilish uchun bu xabarga e’tibor bermang.`, { inline_keyboard: [[{ text: "✅ Ha, o‘chirish", url: `https://t.me/${bot.username}?start=x${mv.code}` }]] }); return true; }
      await sb(`/rest/v1/bf_items?id=eq.${mv.id}&bot_id=eq.${id}`, { service: true, method: "DELETE" });
      await say(`🗑 O‘chirildi: ${mv.title} (${mv.code})`, PANEL); return true;
    }
    // --- eski kinolarga muqova: videoni egasiga yuborib, Telegram bergan rasmni saqlaymiz (xabar darhol o'chadi) ---
    if (t === B.covers) {
      const todo = items.filter((x) => x.kind === "movie" && x.thumb == null && /^tgfile:(video|doc):/.test(x.url ?? ""));
      if (!todo.length) { await say("✅ Hamma kinolarning muqovasi tekshirilgan.", PANEL); return true; }
      const batch = todo.slice(0, 12);
      await say(`⏳ ${batch.length} ta kino tekshirilmoqda… (bir lahza video ko‘rinib o‘chishi mumkin)`, PANEL);
      let okN = 0, noneN = 0, failN = 0;
      for (const x of batch) {
        const fm = x.url!.match(/^tgfile:(video|doc):(.+)$/)!;
        const rr = fm[1] === "video" ? await tg(token, "sendVideo", { chat_id: chat, video: fm[2], disable_notification: true }) : await tg(token, "sendDocument", { chat_id: chat, document: fm[2], disable_notification: true });
        const msg = rr.result as { message_id?: number; video?: Media; document?: Media } | undefined;
        if (rr.ok && msg?.message_id) await tg(token, "deleteMessage", { chat_id: chat, message_id: msg.message_id });
        if (!rr.ok) { failN++; continue; }
        const th = msg?.video?.thumbnail?.file_id ?? msg?.video?.thumb?.file_id ?? msg?.document?.thumbnail?.file_id ?? msg?.document?.thumb?.file_id ?? "";
        const up = await sb(`/rest/v1/bf_items?id=eq.${x.id}&bot_id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ thumb: th.slice(0, 200) }) });
        if (!up.ok) { await say("❌ Bazada «thumb» ustuni yo‘q. Avval SQL ni ishga tushiring.", PANEL); return true; }
        if (th) okN++; else noneN++;
      }
      const rest = Math.max(0, todo.length - batch.length);
      await say(`✅ Muqova qo‘yildi: ${okN}${noneN ? `\nMuqovasiz video: ${noneN}` : ""}${failN ? `\nYuborilmadi: ${failN} (fayl eskirgan bo‘lishi mumkin)` : ""}${rest ? `\n\nYana ${rest} ta qoldi — «${B.covers}» ni qayta bosing.` : ""}`, PANEL); return true;
    }
    if (t === B.panel || t === "/panel" || /^\/panel@/i.test(t)) {
      await clearFlow();
      await say(`🛠 Egasi paneli — ${bot.name}\n\n🎬 Kino qo‘shish: «${B.add}» ni bosing, so‘ng videoni yuboring.\n📺 Avval kanalni ulang: ${cfg.channel_ok ? "✅ ulangan (" + (cfg.channel_title ?? cfg.movie_channel) + ")" : "⬜ hali ulanmagan"}\n\nKino soni: ${items.filter((x) => x.kind === "movie").length}`, PANEL); return true;
    }
    if (t === B.user) { await clearFlow(); await say("Foydalanuvchi ko‘rinishiga qaytdingiz. Panelga qaytish: «" + B.panel + "».", keyboard); return true; }
    // --- kanal ulash ---
    const chm = t.match(/^\/kanal(?:@\w+)?\s+(\S+)$/i);
    if (t === B.chan) { await patchConfig(id, { flow: { step: "chan" } }); await say("📺 Kino kanalingiz nomini yozing (masalan @kino_kanalim).\n\nOldin: 1) ochiq kanal yarating, 2) shu botni kanalga ADMINISTRATOR qiling (xabar joylash huquqi bilan).", kb([[B.cancel]])); return true; }
    if (chm || flow?.step === "chan") {
      const ch = (chm?.[1] ?? t).replace(/^https?:\/\/t\.me\//, "@").replace(/\/.*$/, "");
      if (!CHANNEL_RE.test(ch)) { await say("Kanal nomini @kanalim ko‘rinishida yozing.", kb([[B.cancel]])); return true; }
      const cm = await tg(token, "getChatMember", { chat_id: ch, user_id: Number(token.split(":")[0]) });
      const r = (cm.result ?? {}) as { status?: string; can_post_messages?: boolean };
      const ok = cm.ok && (r.status === "creator" || (r.status === "administrator" && r.can_post_messages !== false));
      if (!ok) { await say(cm.ok ? "❌ Bot bu kanalda administrator emas. Botni kanalga administrator qilib qo‘shing va kanal nomini qayta yuboring." : "❌ Kanal topilmadi yoki bot unga qo‘shilmagan. Nomni tekshiring va botni administrator qiling, so‘ng qayta yuboring.", kb([[B.cancel]])); return true; }
      const ci = await tg(token, "getChat", { chat_id: ch });
      await patchConfig(id, { movie_channel: ch, channel_ok: true, channel_title: String((ci.result as { title?: string } | undefined)?.title ?? ch).slice(0, 80), flow: null });
      await say("✅ Kanal ulandi! Endi «" + B.add + "» orqali kino joylashingiz mumkin.", PANEL); return true;
    }
    // --- ro'yxat / o'chirish ---
    if (t === B.list) {
      const mv = items.filter((x) => x.kind === "movie");
      if (!mv.length) { await say("Hali kino yo‘q. «" + B.add + "» ni bosing.", PANEL); return true; }
      const last = mv.slice(-40).reverse();
      const btns = bot.username ? last.filter((x) => x.code).map((x) => [{ text: `🗑 ${x.code} — ${x.title.slice(0, 30)}`, url: `https://t.me/${bot.username}?start=d${x.code}` }]) : [];
      await say(`📋 Kinolaringiz (${mv.length}). ${btns.length ? "O‘chirish uchun kinoni bosing 👇" : "O‘chirish: /del KOD"}${mv.length > last.length ? `\n\nEng yangi ${last.length} tasi ko‘rsatildi, boshqalari uchun: /del KOD` : ""}`, btns.length ? { inline_keyboard: btns } : PANEL); return true;
    }
    const dm = t.match(/^\/del(?:@\w+)?\s+(\S{1,30})$/i);
    if (dm) {
      const code = dm[1].replace(/^#/, "");
      const del = await sb(`/rest/v1/bf_items?bot_id=eq.${id}&kind=eq.movie&code=eq.${encodeURIComponent(code)}`, { service: true, method: "DELETE", headers: { Prefer: "return=representation" } });
      const gone = del.ok ? ((await del.json().catch(() => [])) as unknown[]).length : 0;
      await say(gone ? `🗑 O‘chirildi: ${code}` : "Bunday kod topilmadi.", PANEL); return true;
    }
    // --- statistika ---
    if (t === B.stat) {
      const sr = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${id}&limit=5000`, { service: true });
      const n = sr.ok ? ((await sr.json()) as unknown[]).length : 0;
      const [ms, tr] = await Promise.all([movieStats(id), topRated(id)]);
      await say(`📊 Statistika\n👥 Obunachilar: ${n}\n🎬 Kinolar: ${items.filter((x) => x.kind === "movie").length}\n👁 Ko‘rishlar: ${ms.total} (bugun ${ms.d1}, 7 kun ${ms.d7})${ms.top.length ? "\n\n🔥 Eng ko‘p ko‘rilgan:\n" + ms.top.map((x) => `${x.code} — ${x.n} marta`).join("\n") : ""}${tr.length ? "\n\n⭐ Eng yuqori baholangan:\n" + tr.map((x) => `${x.code} — ${x.avg} (${x.n} ta baho)`).join("\n") : ""}`, PANEL); return true;
    }
    // --- ommaviy xabar ---
    // --- majburiy obuna (2-3 kanal) ---
    if (t === B.force) { await patchConfig(id, { flow: { step: "force" } }); await say(`🔒 Majburiy obuna kanallarini yozing (3 tagacha, probel bilan): @kanal1 @kanal2\nHozir: ${cfg.force_channel || "yo‘q"}\n\nBot har bir kanalda ADMINISTRATOR bo‘lishi kerak. O‘chirish uchun «yoq» deb yozing.`, kb([[B.cancel]])); return true; }
    if (flow?.step === "force" && t) {
      if (/^(yo[qk‘']*|off|o[‘']?chirish)$/i.test(t)) { await patchConfig(id, { force_channel: "", flow: null }); await say("✅ Majburiy obuna o‘chirildi.", PANEL); return true; }
      const list = parseChannels(t);
      if (!list.length) { await say("Kanallarni @kanal ko‘rinishida yozing (3 tagacha).", kb([[B.cancel]])); return true; }
      const bad: string[] = [];
      for (const ch of list) { const cm = await tg(token, "getChatMember", { chat_id: ch, user_id: Number(token.split(":")[0]) }); const st = (cm.result as { status?: string } | undefined)?.status; if (!cm.ok || !["administrator", "creator"].includes(String(st))) bad.push(ch); }
      if (bad.length) { await say(`❌ Bot bu kanallarda administrator emas: ${bad.join(", ")}\nBotni administrator qiling va qayta yuboring.`, kb([[B.cancel]])); return true; }
      await patchConfig(id, { force_channel: list.join(", "), flow: null }); await say(`✅ Majburiy obuna yoqildi: ${list.join(", ")}`, PANEL); return true;
    }
    // --- yordamchilar (faqat asosiy egasi) ---
    if (isMain && (t === B.helpers || /^\/(un)?helper(@\w+)?(\s+\d+)?$/i.test(t))) {
      const hm = t.match(/^\/(un)?helper(?:@\w+)?\s+(\d{5,15})$/i); const hl = cfg.helpers ?? [];
      if (hm) {
        const hid = Number(hm[2]);
        if (hm[1]) { await patchConfig(id, { helpers: hl.filter((x) => x !== hid) }); await say("✅ Yordamchi olib tashlandi.", PANEL); return true; }
        if (hl.length >= 5) { await say("Ko‘pi bilan 5 ta yordamchi.", PANEL); return true; }
        await patchConfig(id, { helpers: [...new Set([...hl, hid])] }); await say(`✅ Yordamchi qo‘shildi: ${hid}. U botga /start bosib, «${B.panel}» orqali kino qo‘sha oladi.`, PANEL); return true;
      }
      await say(`👥 Yordamchilar: ${hl.length ? hl.join(", ") : "yo‘q"}\n\nQo‘shish: /helper TELEGRAM_ID\nOlib tashlash: /unhelper TELEGRAM_ID\n(ID ni yordamchi botga /id deb yozib bilib oladi.)`, PANEL); return true;
    }
    if (t === B.bc && !isMain) { await say("Ommaviy xabarni faqat asosiy egasi yubora oladi.", PANEL); return true; }
    if (t === B.bc) { await patchConfig(id, { flow: { step: "bc" } }); await say("📢 Barcha obunachilarga yuboriladigan xabarni yozing (soatiga 3 marta, 300 tagacha).", kb([[B.cancel]])); return true; }
    if (flow?.step === "bc" && t) {
      if (!(await allow(`bfbc:${id}`, 3, 3600))) { await clearFlow(); await say("Soatiga 3 martadan ko‘p yuborib bo‘lmaydi.", PANEL); return true; }
      const res = await broadcast(id, token, t, chat);
      await clearFlow(); await say(`✅ Yuborildi: ${res.ok} / ${res.total}`, PANEL); return true;
    }
    // --- rejalashtirilgan xabar (faqat asosiy egasi) ---
    if (t === B.sched && !isMain) { await say("Xabarni rejalashtirishni faqat asosiy egasi qila oladi.", PANEL); return true; }
    const pend = async () => { const pr = await sb(`/rest/v1/bf_scheduled?select=id,run_at,text&bot_id=eq.${id}&sent_at=is.null&order=run_at.asc&limit=10`, { service: true }).catch(() => null); return pr?.ok ? ((await pr.json().catch(() => [])) as { id: number; run_at: string; text: string }[]) : []; };
    if (isMain && (t === B.sched || /^\/reja(lar)?(@\w+)?$/i.test(t))) {
      const list = await pend();
      await patchConfig(id, { flow: { step: "sched" } });
      await say(`⏰ Rejalashtirilgan xabar (Toshkent vaqti)\n\nYozing: «18:30 xabar matni» yoki «25.12 18:30 xabar matni».\nBot shu vaqtda barcha obunachilarga yuboradi (bot faol ishlayotgan bo‘lishi kerak; kechikish bo‘lishi mumkin).${list.length ? "\n\n📋 Rejadagilar:\n" + list.map((x, i) => `${i + 1}) ${fmtTashkent(x.run_at)} — ${x.text.slice(0, 40)}`).join("\n") + "\nBekor qilish: /rejabekor RAQAM" : ""}`, kb([[B.cancel]])); return true;
    }
    const cm2 = isMain ? t.match(/^\/rejabekor(?:@\w+)?\s+(\d{1,2})$/i) : null;
    if (cm2) {
      const row = (await pend())[Number(cm2[1]) - 1];
      if (row) await sb(`/rest/v1/bf_scheduled?id=eq.${row.id}&sent_at=is.null`, { service: true, method: "DELETE" });
      await say(row ? "🗑 Reja bekor qilindi." : "Bunday raqam yo‘q.", PANEL); return true;
    }
    if (isMain && flow?.step === "sched" && t) {
      const p = parseSchedule(t);
      if (!p.ok) { await say(`❌ ${p.error}`, kb([[B.cancel]])); return true; }
      if ((await pend()).length >= 5) { await clearFlow(); await say("Bir vaqtda 5 tadan ortiq reja bo‘lmaydi. Avval /rejabekor RAQAM bilan bittasini o‘chiring.", PANEL); return true; }
      const ins = await sb("/rest/v1/bf_scheduled", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, run_at: p.runAt.toISOString(), text: p.text }) });
      await clearFlow();
      await say(ins.ok ? `✅ Rejalashtirildi: ${fmtTashkent(p.runAt)} (Toshkent)\n\n${p.text.slice(0, 200)}` : "❌ Saqlanmadi. Keyinroq urinib ko‘ring.", PANEL); return true;
    }
    // --- kino qo'shish ---
    if (t === B.add) {
      if (!cfg.channel_ok) { await patchConfig(id, { flow: { step: "chan" } }); await say("Avval kino kanalini ulaymiz.\n\n📺 Kanal nomini yozing (masalan @kino_kanalim). Botni o‘sha kanalga ADMINISTRATOR qilib qo‘ygan bo‘ling.", kb([[B.cancel]])); return true; }
      await patchConfig(id, { flow: { step: "video" } }); await say("🎥 Kino videosini yuboring (Telegram’dan, 2 GB gacha; fayl sifatida ham bo‘ladi).\n\nTez usul: videoga sarlavha qilib «kod | nom | tavsif» yozsangiz, hammasi birdan saqlanadi.", kb([[B.cancel]])); return true;
    }
    if (media) {
      if (!cfg.channel_ok) { await patchConfig(id, { flow: { step: "chan" } }); await say("Avval kino kanalini ulang: kanal nomini yozing (masalan @kino_kanalim). Bot kanalda ADMINISTRATOR bo‘lishi kerak. Shundan keyin videoni qayta yuboring.", kb([[B.cancel]])); return true; }
      const cap = (m0?.caption ?? "").trim();
      const [c1, c2, c3] = cap.split("|").map((x) => x.trim());
      if (c2 !== undefined && /^[A-Za-z0-9_-]{1,30}$/.test(c1) && c2) { await say(await saveMovie(media, c2, c1, c3 ?? "", mthumb), PANEL); return true; }
      await patchConfig(id, { flow: { step: "title", file: media, thumb: mthumb ?? undefined } });
      await say("✅ Video qabul qilindi.\n\n1/3 Kino nomini yozing:", kb([[B.cancel]])); return true;
    }
    if (flow?.step === "title" && t) { await patchConfig(id, { flow: { ...flow, step: "code", title: t.slice(0, 80) } }); await say(`2/3 Kino kodini yozing (foydalanuvchi shuni yozib oladi).\nAvtomatik kod: ${nextCode()}`, kb([[B.auto], [B.cancel]])); return true; }
    if (flow?.step === "code" && t) {
      const code = t === B.auto ? nextCode() : t.replace(/^#/, "");
      if (!/^[A-Za-z0-9_-]{1,30}$/.test(code)) { await say("Kod faqat harf, raqam, - va _ bo‘lsin (30 tagacha).", kb([[B.auto], [B.cancel]])); return true; }
      if (items.some((x) => x.kind === "movie" && x.code?.toLowerCase() === code.toLowerCase())) { await say("❌ Bu kod band. Boshqa kod yozing.", kb([[B.auto], [B.cancel]])); return true; }
      await patchConfig(id, { flow: { ...flow, step: "desc", code } }); await say("3/3 Qisqa tavsif yozing (yoki o‘tkazib yuboring):", kb([[B.skip], [B.cancel]])); return true;
    }
    if (flow?.step === "desc" && t && flow.file && flow.title && flow.code) {
      const res = await saveMovie(flow.file, flow.title, flow.code, t === B.skip ? "" : t, flow.thumb);
      await clearFlow(); await say(res, PANEL); return true;
    }
    if (flow?.step === "video" && t) { await say("🎥 Videoni yuboring (yoki «" + B.cancel + "»).", kb([[B.cancel]])); return true; }
    return false;
  };
  const lower = t.toLowerCase();

  // Egasini ulash: botga /owner KOD (kod bot sahifasida ko'rinadi). Keyin egasi video yuborsa, kino botda saqlanadi.
  if (/^\/id(@\w+)?$/i.test(t)) { await tg(token, "sendMessage", { chat_id: chat, text: `Sizning Telegram ID: ${from?.id ?? chat}\n\nUni saytda «Bot egasi» maydoniga yozing.` }); return NextResponse.json({ ok: true }); }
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
  if (isStaff && bot.kind === "movie") {
    const handled = await ownerPanel();
    if (handled) return NextResponse.json({ ok: true });
  }
  if (!t) return NextResponse.json({ ok: true });

  const sp = t.match(/^\/start(?:@\w+)?\s+([kfr])([A-Za-z0-9_-]{1,31})$/i);
  const deliverCode = sp && sp[1].toLowerCase() === "k" ? sp[2].toLowerCase() : null;
  const favCode = sp && sp[1].toLowerCase() === "f" ? sp[2].toLowerCase() : null;
  const rateArg = sp && sp[1].toLowerCase() === "r" ? sp[2].toLowerCase() : null; // r + yulduz(1-5) + kod
  const sayH = (text: string, markup?: Record<string, unknown>) => tg(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4000), parse_mode: "HTML", disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : keyboard ? { reply_markup: keyboard } : {}) });
  if (!sp && /^\/start(\s|@|$)/i.test(t)) {
    if (isMovie) await sayH(`🎬 <b>${esc(bot.name)}</b>\n━━━━━━━━━━━━━━\n${esc(bot.welcome)}\n\n🔎 <b>Kino kodini</b> yoki nomini yozing\n🎲 yoki «Tasodifiy kino» ni bosing\n⭐ yoqqanini saqlab qo‘ying\n\n👇 <i>Tugmalar pastda</i>\n━━━━━━━━━━━━━━\n<i>${WATERMARK}</i>`, keyboard);
    else await say(`${bot.welcome}\n\n${WATERMARK}`, keyboard);
    if (appBtn) await say("Ilovani ochish uchun tugmani bosing 👇", appBtn);
    return NextResponse.json({ ok: true });
  }
  if (isMovie && lower === "🎬 kinolar ro‘yxati") { await say(listText(items)); return NextResponse.json({ ok: true }); }
  if (isMovie && lower === "🆕 yangi kinolar") {
    const nw = items.filter((x) => x.kind === "movie").slice(-10).reverse();
    await say(nw.length ? "🆕 Yangi kinolar (kodini yuboring):\n" + nw.map((m) => `${m.code ?? "•"} — ${m.title}`).join("\n") : "Hozircha kinolar qo‘shilmagan.");
    return NextResponse.json({ ok: true });
  }
  const special = lower === "🎲 tasodifiy kino" || lower === B.favs.toLowerCase() || lower === B.cont.toLowerCase();
  const btn = deliverCode || favCode || rateArg || special ? undefined : buttons.find((b) => b.title.toLowerCase() === lower);
  if (btn) { await say(btn.body || btn.title); return NextResponse.json({ ok: true }); }
  if (appBtn && /^\/app(\s|@|$)/i.test(t)) { await say("Ilovani ochish uchun tugmani bosing 👇", appBtn); return NextResponse.json({ ok: true }); }

  if (isMovie) {
    const movies = items.filter((x) => x.kind === "movie");
    const uname = bot.username, chans = parseChannels(cfg.force_channel);
    const dl = (c: string, p: "k" | "f" | "r") => (uname ? `https://t.me/${uname}?start=${p}${c}` : null);
    const partNo = (x: { code: string | null }) => Number(x.code?.match(/_(\d+)$/)?.[1] ?? 0);
    const byCode = (c: string) => movies.find((x) => x.code?.toLowerCase() === c);
    // Serial: kodlar 12_1, 12_2 … ; «12» yozilsa 1-qism chiqadi
    const seriesFirst = (c: string) => movies.filter((x) => x.code?.toLowerCase().startsWith(c + "_")).sort((x, y) => partNo(x) - partNo(y))[0];
    if (/^\/(list|kinolar)(\s|@|$)/i.test(t)) { await say(listText(items)); return NextResponse.json({ ok: true }); }

    if (rateArg) {
      const stars = Number(rateArg[0]), m = stars >= 1 && stars <= 5 ? byCode(rateArg.slice(1)) : undefined;
      if (!m) await say("Bu kino topilmadi.");
      else {
        const rr = await sb("/rest/v1/bf_ratings?on_conflict=bot_id,chat_id,code", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ bot_id: id, chat_id: chat, code: m.code, stars }) }).catch(() => null);
        await say(rr?.ok ? `⭐ Rahmat! «${m.title}» ga ${stars} ball berdingiz.` : "Baho saqlanmadi, keyinroq urinib ko‘ring.");
      }
      return NextResponse.json({ ok: true });
    }
    if (favCode) {
      const m = byCode(favCode);
      if (!m) await say("Bu kino topilmadi.");
      else {
        const fr = await sb("/rest/v1/bf_favs?on_conflict=bot_id,chat_id,code", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ bot_id: id, chat_id: chat, code: m.code }) }).catch(() => null);
        await say(fr?.ok ? `❤️ «${m.title}» sevimlilarga saqlandi.\n«${B.favs}» tugmasidan ko‘rasiz.` : "Saqlab bo‘lmadi, keyinroq urinib ko‘ring.");
      }
      return NextResponse.json({ ok: true });
    }
    if (lower === B.favs.toLowerCase()) {
      const fr = await sb(`/rest/v1/bf_favs?select=code&bot_id=eq.${id}&chat_id=eq.${chat}&order=created_at.desc&limit=30`, { service: true }).catch(() => null);
      const codes = fr?.ok ? ((await fr.json().catch(() => [])) as { code: string }[]).map((x) => x.code) : [];
      const list = codes.map((c) => byCode(c.toLowerCase())).filter((x): x is NonNullable<typeof x> => !!x);
      await say(list.length ? "⭐ Sevimli kinolaringiz (kodini yuboring):\n" + list.map((x) => `${x.code} — ${x.title}`).join("\n") : "Hali sevimli kino yo‘q. Kino ostidagi «❤️ Saqlash» tugmasini bosing.");
      return NextResponse.json({ ok: true });
    }
    let last: string | null = null;
    if (lower === B.cont.toLowerCase()) {
      const lr = await sb(`/rest/v1/bf_subscribers?select=last_code&bot_id=eq.${id}&chat_id=eq.${chat}`, { service: true }).catch(() => null);
      last = lr?.ok ? (((await lr.json().catch(() => [])) as { last_code: string | null }[])[0]?.last_code ?? null) : null;
      if (!last) { await say("Hali kino ko‘rmagansiz. Kino kodini yuboring 🎬"); return NextResponse.json({ ok: true }); }
    }
    const rnd = lower === "🎲 tasodifiy kino" ? movies[Math.floor(Math.random() * movies.length)] : undefined;
    if (lower === "🎲 tasodifiy kino" && !rnd) { await say("Hozircha kinolar qo‘shilmagan."); return NextResponse.json({ ok: true }); }
    const q = (rnd?.code ?? last ?? deliverCode ?? lower.replace(/^#/, "")).toLowerCase();
    const byTitle = q.length >= 3 ? movies.filter((x) => x.title.toLowerCase().includes(q)) : [];
    const exact = byCode(q) ?? seriesFirst(q) ?? rnd;
    if (!exact && byTitle.length > 1) { await say("🔎 Bir nechta kino topildi. Kodini yuboring:\n" + byTitle.slice(0, 15).map((x) => `${x.code ?? "•"} — ${x.title}`).join("\n")); return NextResponse.json({ ok: true }); }
    const m = exact ?? byTitle[0];
    if (m && chans.length && m0?.from?.id) {
      const missing: string[] = [];
      for (const ch of chans) {
        const cm = await tg(token, "getChatMember", { chat_id: ch, user_id: m0.from.id });
        if (!cm.ok) { await log(id, "warn", `Majburiy obuna tekshirilmadi (${ch}): bot kanalda admin emas`); continue; }
        if (!["creator", "administrator", "member", "restricted"].includes(String((cm.result as { status?: string } | undefined)?.status))) missing.push(ch);
      }
      if (missing.length) {
        const retry = m.code && dl(m.code, "k");
        await say(`🔒 Kinoni ko‘rish uchun avval ${missing.length > 1 ? "kanallarimizga" : "kanalimizga"} a‘zo bo‘ling${retry ? ", so‘ng «✅ Tekshirish» ni bosing" : ", so‘ng kodni qayta yuboring"}.`, { inline_keyboard: [...missing.map((ch) => [{ text: `📢 ${ch}`, url: `https://t.me/${ch.slice(1)}` }]), ...(retry ? [[{ text: "✅ Tekshirish", url: retry }]] : [])] });
        return NextResponse.json({ ok: true });
      }
    }
    if (m) {
      await sb("/rest/v1/bf_views", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, code: String(m.code ?? m.title).slice(0, 80), chat_id: chat }) }).catch(() => null);
      if (Math.random() < 0.003) await sb("/rest/v1/rpc/bf_cleanup", { service: true, method: "POST", body: "{}" }).catch(() => null);
      if (m.code) await sb(`/rest/v1/bf_subscribers?bot_id=eq.${id}&chat_id=eq.${chat}`, { service: true, method: "PATCH", body: JSON.stringify({ last_code: m.code }) }).catch(() => null);
      // Kino ostidagi zamonaviy tugmalar: keyingi qism, saqlash, ulashish, kanal
      const sm = m.code?.match(/^(.*)_(\d+)$/), nx = sm ? byCode(`${sm[1]}_${Number(sm[2]) + 1}`.toLowerCase()) : undefined;
      const ik: { text: string; url: string }[][] = [];
      if (nx?.code && dl(nx.code, "k")) ik.push([{ text: `⏭ Keyingi qism (${partNo(nx)}-qism)`, url: dl(nx.code, "k")! }]);
      const r3: { text: string; url: string }[] = [];
      if (m.code && dl(m.code, "f")) r3.push({ text: "❤️ Saqlash", url: dl(m.code, "f")! });
      if (uname && m.code) r3.push({ text: "📤 Ulashish", url: `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${uname}?start=k${m.code}`)}&text=${encodeURIComponent("🎬 " + m.title)}` });
      if (r3.length) ik.push(r3);
      if (m.code && uname) ik.push([1, 2, 3, 4, 5].map((n) => ({ text: `${n}⭐`, url: dl(`${n}${m.code}`, "r")! })));
      if (chans[0]) ik.push([{ text: "📢 Kanalimiz", url: `https://t.me/${chans[0].slice(1)}` }]);
      const mk = ik.length ? { inline_keyboard: ik } : keyboard;
      const fm = m.url?.match(/^tgfile:(video|doc):(.+)$/);
      if (fm) {
        const cap = `🎬 <b>${esc(m.title)}</b>${sm ? ` · ${sm[2]}-qism` : ""}${m.body ? `\n\n<i>${esc(m.body)}</i>` : ""}${m.code ? `\n\n🔑 Kod: <code>${esc(m.code)}</code>` : ""}\n⚡ ${WATERMARK}`.slice(0, 1000);
        const r1 = fm[1] === "video" ? await tg(token, "sendVideo", { chat_id: chat, video: fm[2], caption: cap, parse_mode: "HTML", supports_streaming: true, ...(mk ? { reply_markup: mk } : {}) }) : await tg(token, "sendDocument", { chat_id: chat, document: fm[2], caption: cap, parse_mode: "HTML", ...(mk ? { reply_markup: mk } : {}) });
        if (!r1.ok) await say(`🎬 ${m.title}\n\nFayl yuborilmadi.`);
        if (r1.ok && m.thumb == null && m.id) { // eski kino: birinchi yuborilganda muqovasi o'zi saqlanadi
          const rm = r1.result as { video?: Media; document?: Media } | undefined;
          const th = rm?.video?.thumbnail?.file_id ?? rm?.video?.thumb?.file_id ?? rm?.document?.thumbnail?.file_id ?? rm?.document?.thumb?.file_id;
          if (th) after(async () => { await sb(`/rest/v1/bf_items?id=eq.${m.id}&bot_id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ thumb: th.slice(0, 200) }) }).catch(() => null); });
        }
        return NextResponse.json({ ok: true });
      }
      const tm = m.url?.match(/^https:\/\/t\.me\/(?:c\/(\d+)|([A-Za-z0-9_]{4,}))\/(\d+)/);
      let sent = false;
      if (tm) {
        const from = tm[1] ? `-100${tm[1]}` : `@${tm[2]}`;
        sent = (await tg(token, "copyMessage", { chat_id: chat, from_chat_id: from, message_id: Number(tm[3]), ...(mk ? { reply_markup: mk } : {}) })).ok;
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

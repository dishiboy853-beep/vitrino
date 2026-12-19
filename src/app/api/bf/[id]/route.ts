import { NextResponse, after } from "next/server";
import { allow } from "@/lib/auth";
import { runDue, sendBroadcast, GENRES, announceMovie, notifyRequesters, CHANNEL_RE, movieStats, parseChannels, WATERMARK, ownerCode, patchConfig, UUID, decrypt, enforceExpiry, getConfig, hookOff, isLive, log, miniAppUrl, secretEq, type BfBot, type BfItem, type BotConfig } from "@/lib/bf";
import { sb } from "@/lib/supabase";
import { tg, tgUpload } from "@/lib/telegram";
import { reelFromFileId } from "@/lib/reel";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Javobdan keyingi ishlar (jurnal, obunachi yozuvi, reja) foydalanuvchini kuttirmaydi.
const bg = async (fn: () => Promise<unknown>) => { const run = () => fn().catch(() => null); try { after(run); } catch { await run(); } };
const lastDue = new Map<string, number>();
const PROD = process.env.NODE_ENV === "production";
// Tezlik uchun: bot yozuvi 30 soniya, a'zolik tekshiruvi 90 soniya xotirada saqlanadi (faqat ijobiy natija)
const botCache = new Map<string, { row: unknown; exp: number }>();
const memberCache = new Map<string, number>();

// Mijoz botlari uchun haqiqiy Telegram webhook. Har bir bot o'z maxfiy kaliti bilan tekshiriladi.
const B = { panel: "🛠 Egasi paneli", add: "➕ Kino qo‘shish", list: "📋 Kinolarim", stat: "📊 Statistika", bc: "📢 Xabar yuborish", chan: "📺 Kanalni ulash", user: "👤 Foydalanuvchi ko‘rinishi", cancel: "❌ Bekor qilish", auto: "🔢 Avtomatik kod", skip: "⏭ O‘tkazib yuborish", helpers: "👥 Yordamchilar", force: "🔒 Majburiy obuna", favs: "⭐ Sevimlilarim", cont: "▶️ Davom ettirish", prem: "💎 Premium", reel: "🎞 Reel yasash", later: "⏰ Rejalash", covers: "🖼 Muqovalarni yangilash", ann: "📣 Avto e‘lon", reqs: "📥 So‘rovlar" };
const esc = (x: string) => x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const listText = (items: { kind: string; code: string | null; title: string }[]) => {
  const movies = items.filter((x) => x.kind === "movie");
  return movies.length ? "🎬 Kinolar (kodini yuboring):\n" + movies.slice(0, 60).map((m) => `${m.code ?? "•"} — ${m.title}`).join("\n") : "Hozircha kinolar qo‘shilmagan.";
};

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return new NextResponse(null, { status: 404 });
  type BotRow = BfBot & { token_enc: string; webhook_secret: string };
  const hit = PROD ? botCache.get(id) : undefined;
  let bot: BotRow | undefined = hit && hit.exp > Date.now() ? (hit.row as BotRow) : undefined;
  if (!bot) {
    const r = await sb(`/rest/v1/bf_bots?select=id,user_id,name,kind,username,status,running,welcome,auto_reply,trial_ends_at,paid_until,deleted_at,token_enc,webhook_secret&id=eq.${id}`, { service: true });
    [bot] = r.ok ? ((await r.json()) as BotRow[]) : [];
    if (bot && PROD) botCache.set(id, { row: bot, exp: Date.now() + 30_000 });
  }
  if (!bot || !secretEq(req.headers.get("x-telegram-bot-api-secret-token") ?? "", bot.webhook_secret)) return new NextResponse(null, { status: 403 });
  const token = decrypt(bot.token_enc);
  if (!token) return NextResponse.json({ ok: false });
  if (!bot.running || !isLive(bot)) {
    // Muddat tugagan yoki to'xtatilgan bot: webhook o'chiriladi va holat yangilanadi.
    await hookOff(token); await enforceExpiry(bot.user_id);
    return NextResponse.json({ ok: true });
  }
  // Bir vaqtda: limit tekshiruvi, sozlama va kinolar ro'yxati (ketma-ket emas — tezroq)
  const itemsP = sb(`/rest/v1/bf_items?select=id,kind,code,title,body,url,thumb,genre&bot_id=eq.${id}&order=sort.asc,created_at.asc&limit=400`, { service: true });
  const [okRate, cfg] = await Promise.all([allow(`bfhook:${id}`, 240, 60), getConfig(id)]) as [boolean, BotConfig];
  if (!okRate) { itemsP.catch(() => null); return NextResponse.json({ ok: true }); }
  if (process.env.NODE_ENV !== "production" || Date.now() - (lastDue.get(id) ?? 0) > 30000) { lastDue.set(id, Date.now()); await bg(() => runDue(id, token)); }
  type Media = { file_id: string; thumbnail?: { file_id?: string }; thumb?: { file_id?: string } };
  let upd: { message?: { chat?: { id?: number; type?: string }; from?: { id?: number; first_name?: string; username?: string }; text?: string; caption?: string; reply_to_message?: { text?: string }; video?: Media; document?: Media; animation?: Media; photo?: { file_id: string }[] } };
  try { upd = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const m0 = upd.message, chat = m0?.chat?.id, t = (m0?.text ?? "").trim().slice(0, 1000);
  const media = m0?.video ? `video:${m0.video.file_id}` : m0?.animation ? `doc:${m0.animation.file_id}` : m0?.document ? `doc:${m0.document.file_id}` : null;
  const photo = m0?.photo?.length ? m0.photo[m0.photo.length - 1].file_id : null; // muqova uchun rasm
  const mm = m0?.video ?? m0?.animation ?? m0?.document;
  const mthumb = mm ? (mm.thumbnail?.file_id ?? mm.thumb?.file_id ?? null) : null; // Telegram video muqovasi
  if (!chat || m0?.chat?.type !== "private" || (!t && !media && !photo)) return NextResponse.json({ ok: true });
  // Obunachini eslab qolamiz (ommaviy xabar uchun). Jadval bo'lmasa jim o'tib ketadi.
  const from = upd.message?.from;
  const who = `${from?.first_name ?? "Foydalanuvchi"}${from?.username ? ` (@${from.username})` : ""}`;
  await bg(async () => {
    if (cfg.owner_chat && cfg.owner_chat !== chat) {
      const ex = await sb(`/rest/v1/bf_subscribers?select=chat_id&bot_id=eq.${id}&chat_id=eq.${chat}`, { service: true }).catch(() => null);
      const known = ex?.ok ? ((await ex.json().catch(() => [])) as unknown[]).length > 0 : true;
      if (!known) await tg(token, "sendMessage", { chat_id: cfg.owner_chat, text: `🆕 Yangi obunachi: ${who}` });
    }
    await sb("/rest/v1/bf_subscribers?on_conflict=bot_id,chat_id", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ bot_id: id, chat_id: chat, first_name: from?.first_name?.slice(0, 100) ?? null, username: from?.username?.slice(0, 64) ?? null, blocked: false, last_seen: new Date().toISOString() }) }).catch(() => null);
  });

  const ir = await itemsP;
  const items = ir.ok ? ((await ir.json()) as Pick<BfItem, "id" | "kind" | "code" | "title" | "body" | "url" | "thumb" | "genre">[]) : [];
  const isMovie = bot.kind === "movie", miniMode = isMovie && cfg.movie_mode === "miniapp";
  const own = items.filter((x) => x.kind === "button");
  // Kino botda tayyor tugmalar: ro'yxat va yordam (Mini App rejimida ilova tugmasi ham)
  const builtin = isMovie ? [{ kind: "button", code: null, title: "🎬 Kinolar ro‘yxati", body: "", url: null }, { kind: "button", code: null, title: "🆕 Yangi kinolar", body: "", url: null }, { kind: "button", code: null, title: "🎲 Tasodifiy kino", body: "", url: null }, { kind: "button", code: null, title: B.favs, body: "", url: null }, { kind: "button", code: null, title: B.cont, body: "", url: null }, { kind: "button", code: null, title: "🙋 Kino so‘rash", body: "Kerakli kino nomini yozing. Bizda bo‘lmasa, «🙋 Egasiga so‘rash» tugmasi chiqadi — kino qo‘shilsa, sizga xabar beramiz.", url: null }, { kind: "button", code: null, title: "ℹ️ Qanday ishlaydi", body: "Kino kodini yuboring (masalan 12) yoki nomini yozing — bot kinoni yuboradi.", url: null }] : [];
  const buttons = [...builtin, ...own] as typeof own;
  const rows: { text: string }[][] = [];
  buttons.forEach((b, i) => { if (i % 2 === 0) rows.push([]); rows[rows.length - 1].push({ text: b.title }); });
  const isMain = cfg.owner_chat === chat, isStaff = isMain || (cfg.helpers ?? []).includes(chat);
  if (isMovie && isStaff) rows.push([{ text: B.panel }]);
  const keyboard = rows.length ? { keyboard: rows, resize_keyboard: true, is_persistent: true, input_field_placeholder: isMovie ? "🔎 Kino kodi yoki nomini yozing…" : "Xabar yozing…" } : undefined;
  const say = async (text: string, markup?: Record<string, unknown>) => {
    const res = await tg(token, "sendMessage", { chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : keyboard ? { reply_markup: keyboard } : {}) });
    await bg(() => log(id, res.ok ? "msg" : "error", res.ok ? "xabar" : "Javob yuborilmadi"));
  };
  const appBtn = bot.kind === "miniapp" || miniMode ? { inline_keyboard: [[{ text: "📱 Ilovani ochish", web_app: { url: miniAppUrl(id) } }]] } : undefined;

  // ===== Egasi paneli (kino botda hamma narsa botning o'zidan) =====
  const kb = (r: string[][]) => ({ keyboard: r.map((x) => x.map((text) => ({ text }))), resize_keyboard: true });
  const PANEL = kb([[B.add, B.list], [B.stat, ...(isMain ? [B.bc] : [])], [B.chan, B.force], [B.prem, ...(isMain ? [B.later] : [])], [B.reel, B.covers], [B.reqs, ...(isMain ? [B.ann] : [])], ...(isMain ? [[B.helpers, B.user]] : [[B.user]])]);
  const nextCode = () => { const n = items.filter((x) => x.kind === "movie").map((x) => Number(x.code)).filter(Number.isFinite); return String((n.length ? Math.max(...n) : 0) + 1); };
  const clearFlow = () => patchConfig(id, { flow: null });
  let saved: { code: string; title: string; body: string; thumb: string | null } | null = null;
  const saveMovie = async (file: string, title: string, code: string, desc: string, thumb?: string | null) => {
    if (items.filter((x) => x.kind === "movie").length >= 300) return "❌ Kinolar chegarasi (300) to‘ldi.";
    // Muqova ustuni (thumb) hali yo'q bo'lsa, kino baribir saqlanadi (muqovasiz)
    const put = (withThumb: boolean) => sb("/rest/v1/bf_items", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, kind: "movie", code, title: title.slice(0, 80), body: desc.slice(0, 500), url: `tgfile:${file}`, ...(withThumb && thumb ? { thumb: thumb.slice(0, 200) } : {}) }) });
    let ins = await put(true);
    if (!ins.ok && ins.status !== 409 && thumb) ins = await put(false);
    if (ins.ok) {
      saved = { code, title, body: desc, thumb: thumb ?? null };
      await bg(() => notifyRequesters(id, token, bot.username, { code, title }));
      if (cfg.auto_announce) await bg(async () => { const r = await announceMovie(id, token, bot.username, { code, title, body: desc, thumb }, chat); await tg(token, "sendMessage", { chat_id: cfg.owner_chat ?? chat, text: `📣 E‘lon yuborildi: ${r.ok} / ${r.total}` }); });
      return `✅ Saqlandi!\n\n🎬 ${title}\n🔑 Kod: ${code}\n\nFoydalanuvchi botga «${code}» deb yozsa, kino yuboriladi. Sinab ko‘ring 👆\n\nYana qo‘shish uchun videoni yuboring.`;
    }
    return ins.status === 409 ? "❌ Bu kod band. Boshqa kod yozing." : "❌ Saqlanmadi. Qayta urinib ko‘ring.";
  };
  const annHint = async () => { // yangi kinodan keyin: e'lon qilish tugmasi (avto e'lon o'chiq bo'lsa)
    if (saved && !cfg.auto_announce && isMain && bot.username) await say("📣 Obunachilarga yangi kino haqida xabar yuboraymi?", { inline_keyboard: [[{ text: "📣 E‘lon qilish", url: `https://t.me/${bot.username}?start=oa${(saved as { code: string }).code}` }]] });
  };
  const ownerPanel = async (): Promise<boolean> => {
    const flow = cfg.flow ?? null;
    if (t === B.cancel || /^\/cancel(@\w+)?$/i.test(t)) { await clearFlow(); await say("Bekor qilindi. Kerakli bo‘limni tanlang 👇", PANEL); return true; }
    if (t === B.panel || t === "/panel" || /^\/panel@/i.test(t)) {
      await clearFlow();
      await say(`🛠 Egasi paneli — ${bot.name}\n\n🎬 Kino qo‘shish: «${B.add}» ni bosing, so‘ng videoni yuboring.\n📺 Avval kanalni ulang: ${cfg.channel_ok ? "✅ ulangan (" + (cfg.channel_title ?? cfg.movie_channel) + ")" : "⬜ hali ulanmagan"}\n\nKino soni: ${items.filter((x) => x.kind === "movie").length}`, PANEL); return true;
    }
    if (t === B.user) { await clearFlow(); await say("Foydalanuvchi ko‘rinishiga qaytdingiz. Panelga qaytish: «" + B.panel + "».", keyboard); return true; }
    // --- kino amallari (ro'yxatdagi tugmalar, "o" bilan boshlanadi): e=menyu n=nom t=tavsif c=kod p=muqova g/s=janr d/x=o'chirish a=e'lon ---
    const sd = t.match(/^\/start(?:@\w+)?\s+o([dxaenctpgs])([A-Za-z0-9_-]{1,32})$/i);
    if (sd) {
      const op = sd[1].toLowerCase(), gm = op === "s" ? sd[2].match(/^(\d{2})(.+)$/) : null;
      const key = (gm ? gm[2] : sd[2]).toLowerCase();
      const mv = items.find((x) => x.kind === "movie" && x.code?.toLowerCase() === key);
      if (!mv || !mv.code) { await say("Bu kino topilmadi (allaqachon o‘chirilgan bo‘lishi mumkin).", PANEL); return true; }
      const lk = (p: string) => `https://t.me/${bot.username}?start=o${p}`;
      if (op === "e") {
        await clearFlow();
        await say(`✏️ «${mv.title}»\n🔑 Kod: ${mv.code}\n🏷 Janr: ${mv.genre || "yo‘q"}\n🖼 Muqova: ${mv.thumb ? "bor" : "yo‘q"}\n📝 ${mv.body || "tavsif yo‘q"}`, { inline_keyboard: [[{ text: "✏️ Nom", url: lk(`n${mv.code}`) }, { text: "📝 Tavsif", url: lk(`t${mv.code}`) }], [{ text: "🔑 Kod", url: lk(`c${mv.code}`) }, { text: "🖼 Muqova", url: lk(`p${mv.code}`) }], [{ text: "🏷 Janr", url: lk(`g${mv.code}`) }, { text: "🗑 O‘chirish", url: lk(`d${mv.code}`) }], ...(isMain ? [[{ text: "📣 E‘lon qilish", url: lk(`a${mv.code}`) }]] : [])] }); return true;
      }
      const prompts: Record<string, [string, string]> = { n: ["name", "✏️ Yangi nomni yozing:"], t: ["desc", "📝 Yangi tavsifni yozing (o‘chirish uchun «-» yozing):"], c: ["code", "🔑 Yangi kodni yozing (harf, raqam, - va _).\n⚠️ Kod o‘zgarsa, sevimli, baho va eski havolalar eski kodga bog‘liq qoladi."], p: ["cover", "🖼 Muqova uchun rasmni surat sifatida yuboring:"] };
      if (prompts[op]) { await patchConfig(id, { flow: { step: "edit", field: prompts[op][0], code: mv.code } }); await say(prompts[op][1], kb([[B.cancel]])); return true; }
      if (op === "g") { await say(`🏷 «${mv.title}» uchun janrni tanlang:`, { inline_keyboard: [...GENRES.reduce<{ text: string; url: string }[][]>((acc, g, i) => { if (i % 2 === 0) acc.push([]); acc[acc.length - 1].push({ text: g, url: lk(`s${String(i + 1).padStart(2, "0")}${mv.code}`) }); return acc; }, []), [{ text: "❌ Janrsiz", url: lk(`s00${mv.code}`) }]] }); return true; }
      if (op === "s") {
        const gi = Number(gm?.[1] ?? 0), genre = gi >= 1 && gi <= GENRES.length ? GENRES[gi - 1] : null;
        const up = await sb(`/rest/v1/bf_items?id=eq.${mv.id}&bot_id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ genre }) });
        await say(up.ok ? `✅ Janr: ${genre ?? "olib tashlandi"}` : "❌ Bazada «genre» ustuni yo‘q. Avval SQL ni ishga tushiring.", PANEL); return true;
      }
      if (op === "a") {
        if (!isMain) { await say("E‘lonni faqat asosiy egasi yubora oladi.", PANEL); return true; }
        if (!(await allow(`bfann:${id}`, 10, 3600))) { await say("Soatiga 10 martadan ko‘p e‘lon yuborib bo‘lmaydi.", PANEL); return true; }
        const r = await announceMovie(id, token, bot.username, { code: mv.code, title: mv.title, body: mv.body, thumb: mv.thumb || null, genre: mv.genre }, chat);
        await say(`📣 E‘lon yuborildi: ${r.ok} / ${r.total}`, PANEL); return true;
      }
      if (op === "d") { await say(`🗑 «${mv.title}» (kod: ${mv.code}) o‘chirilsinmi?\n\nBekor qilish uchun bu xabarga e’tibor bermang.`, { inline_keyboard: [[{ text: "✅ Ha, o‘chirish", url: lk(`x${mv.code}`) }]] }); return true; }
      await sb(`/rest/v1/bf_items?id=eq.${mv.id}&bot_id=eq.${id}`, { service: true, method: "DELETE" });
      await say(`🗑 O‘chirildi: ${mv.title} (${mv.code})`, PANEL); return true;
    }
    // --- tahrirlash qadami: yangi nom / tavsif / kod / muqova rasmi ---
    if (flow?.step === "edit" && flow.code && flow.field) {
      const cur = items.find((x) => x.kind === "movie" && x.code?.toLowerCase() === flow.code!.toLowerCase());
      const isBtn = Object.values(B).includes(t);
      if (!cur) { await clearFlow(); await say("Kino topilmadi.", PANEL); return true; }
      const done = async (patch: Record<string, unknown>, okMsg: string) => {
        const r = await sb(`/rest/v1/bf_items?id=eq.${cur.id}&bot_id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify(patch) });
        await clearFlow(); await say(r.ok ? okMsg : r.status === 409 ? "❌ Bu kod band." : "❌ Saqlanmadi. Qayta urinib ko‘ring.", PANEL); return true;
      };
      if (flow.field === "cover") {
        if (photo) return done({ thumb: photo.slice(0, 200) }, "✅ Muqova yangilandi. Mini App’da ko‘rinadi.");
        if (t && !isBtn) { await say("Rasmni surat sifatida yuboring (yoki «" + B.cancel + "»).", kb([[B.cancel]])); return true; }
      } else if (t && !isBtn) {
        if (flow.field === "name") return done({ title: t.slice(0, 80) }, `✅ Nom yangilandi: ${t.slice(0, 80)}`);
        if (flow.field === "desc") return done({ body: t === "-" ? "" : t.slice(0, 500) }, "✅ Tavsif yangilandi.");
        const nc = t.replace(/^#/, "");
        if (!/^[A-Za-z0-9_-]{1,30}$/.test(nc)) { await say("Kod faqat harf, raqam, - va _ bo‘lsin (30 tagacha).", kb([[B.cancel]])); return true; }
        if (items.some((x) => x.kind === "movie" && x.id !== cur.id && x.code?.toLowerCase() === nc.toLowerCase())) { await say("❌ Bu kod band. Boshqa kod yozing.", kb([[B.cancel]])); return true; }
        return done({ code: nc }, `✅ Kod yangilandi: ${nc}`);
      }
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
    // --- avto e'lon va so'rovlar ---
    if (t === B.ann) {
      if (!isMain) { await say("Buni faqat asosiy egasi o‘zgartira oladi.", PANEL); return true; }
      const on = !cfg.auto_announce; await patchConfig(id, { auto_announce: on });
      await say(on ? "✅ Avto e‘lon yoqildi: har yangi kino qo‘shilganda obunachilarga muqova bilan xabar ketadi. Ko‘p kino yuklayotganda o‘chirib turing." : "Avto e‘lon o‘chirildi. Kino qo‘shilgach «📣 E‘lon qilish» tugmasi chiqadi.", PANEL); return true;
    }
    if (t === B.reqs) {
      const rq = await sb(`/rest/v1/bf_requests?select=text&bot_id=eq.${id}&sent_at=not.is.null&notified_at=is.null&order=created_at.desc&limit=60`, { service: true }).catch(() => null);
      const rows = rq?.ok ? ((await rq.json().catch(() => [])) as { text: string }[]) : [];
      const cnt = new Map<string, number>(); rows.forEach((r) => { const k = r.text.trim().toLowerCase(); cnt.set(k, (cnt.get(k) ?? 0) + 1); });
      const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
      await say(top.length ? "📥 So‘ralgan kinolar:\n" + top.map(([k, n]) => `${n}× ${k}`).join("\n") + "\n\nShu kinoni qo‘shsangiz, so‘ragan odamlarga avtomatik xabar boradi." : "Hozircha so‘rov yo‘q.", PANEL); return true;
    }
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
      const btns = bot.username ? last.filter((x) => x.code).map((x) => [{ text: `✏️ ${x.code} — ${x.title.slice(0, 24)}`, url: `https://t.me/${bot.username}?start=oe${x.code}` }, { text: "🗑", url: `https://t.me/${bot.username}?start=od${x.code}` }]) : [];
      await say(`📋 Kinolaringiz (${mv.length}). ${btns.length ? "Tahrirlash (✏️) yoki o‘chirish (🗑) uchun bosing 👇" : "O‘chirish: /del KOD"}${mv.length > last.length ? `\n\nEng yangi ${last.length} tasi ko‘rsatildi, boshqalari uchun: /del KOD` : ""}`, btns.length ? { inline_keyboard: btns } : PANEL); return true;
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
      const ms = await movieStats(id);
      await say(`📊 Statistika\n👥 Obunachilar: ${n}\n🎬 Kinolar: ${items.filter((x) => x.kind === "movie").length}\n👁 Ko‘rishlar: ${ms.total} (bugun ${ms.d1}, 7 kun ${ms.d7})${ms.top.length ? "\n\n🔥 Eng ko‘p ko‘rilgan:\n" + ms.top.map((x) => `${x.code} — ${x.n} marta`).join("\n") : ""}`, PANEL); return true;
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
      const br = await sendBroadcast(id, token, t, chat);
      await clearFlow(); await say(`✅ Yuborildi: ${br.ok} / ${br.total}`, PANEL); return true;
    }
    // --- premium (VIP) ---
    if (t === B.prem) {
      const pl = cfg.premium ?? [];
      await say(`💎 Premium kinolar\n\nPullik kinoni faqat VIP foydalanuvchi ko‘radi. To‘lovni o‘zingiz qabul qilasiz (Click/Payme/naqd), keyin foydalanuvchiga VIP berasiz.\n\n• /premium KOD — kinoni premium qilish / qaytarish\n${isMain ? "• /vip ID KUN — foydalanuvchiga VIP berish (masalan /vip 123456789 30)\n• /unvip ID — VIP ni olib tashlash\n" : ""}\nHozir premium: ${pl.length ? pl.join(", ") : "yo‘q"}\n💡 Foydalanuvchi o‘z ID sini /id buyrug‘i bilan biladi.`, PANEL); return true;
    }
    const pm = t.match(/^\/premium(?:@\w+)?\s+(\S{1,30})$/i);
    if (pm) {
      const c = pm[1].toLowerCase();
      if (!items.some((x) => x.kind === "movie" && x.code?.toLowerCase() === c)) { await say("Bunday kodli kino yo‘q.", PANEL); return true; }
      const pl = cfg.premium ?? [];
      const next = pl.includes(c) ? pl.filter((x) => x !== c) : [...pl, c].slice(0, 200);
      await patchConfig(id, { premium: next }); await say(next.includes(c) ? `💎 «${c}» endi premium. Faqat VIP ko‘radi.` : `✅ «${c}» endi hamma uchun ochiq.`, PANEL); return true;
    }
    const vm = isMain ? t.match(/^\/vip(?:@\w+)?\s+(\d{5,15})\s+(\d{1,3})$/i) : null;
    if (vm) {
      const days = Math.min(365, Math.max(1, Number(vm[2])));
      const vr = await sb("/rest/v1/bf_vip_list?on_conflict=bot_id,chat_id", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ bot_id: id, chat_id: Number(vm[1]), until: new Date(Date.now() + days * 86400000).toISOString() }) });
      if (vr.ok) await tg(token, "sendMessage", { chat_id: Number(vm[1]), text: `💎 Sizga ${days} kunlik VIP berildi! Premium kinolar ochiq.` }).catch(() => null);
      await say(vr.ok ? `✅ ${vm[1]} ga ${days} kunlik VIP berildi.` : "Saqlab bo‘lmadi.", PANEL); return true;
    }
    const um = isMain ? t.match(/^\/unvip(?:@\w+)?\s+(\d{5,15})$/i) : null;
    if (um) { await sb(`/rest/v1/bf_vip_list?bot_id=eq.${id}&chat_id=eq.${um[1]}`, { service: true, method: "DELETE" }); await say("✅ VIP olib tashlandi.", PANEL); return true; }
    // --- Reel: kinoni tanlaydi, bot o'rtasidan 60 soniya kesib, kod va bot havolasi bilan yuboradi ---
    if (t === B.reel) {
      const mv = items.filter((x) => x.kind === "movie" && x.code && /^tgfile:(video|doc):/.test(x.url ?? "")).slice(-20).reverse();
      if (!mv.length) { await say("🎞 Reel uchun avval botga kino qo‘shing («" + B.add + "»).", PANEL); return true; }
      await patchConfig(id, { flow: { step: "reel" } });
      const rr: string[][] = [];
      mv.forEach((x, i) => { if (i % 2 === 0) rr.push([]); rr[rr.length - 1].push(`🎞 ${x.code} · ${x.title.slice(0, 18)}`); });
      await say("🎞 Reel yasash\n\nKinoni tanlang — bot uning O‘RTASIDAN 60 soniyani kesib, vertikal video qiladi, ustiga kino kodi va bot manzilini yozadi. Tayyor videoni shu yerda olasiz (Instagram/YouTube’ga joylash uchun).\n\n⚠️ Faqat 20 MB gacha kinolar uchun (Telegram cheklovi). Mualliflik huquqi sizda bo‘lgan kinolardan foydalaning.", kb([...rr, [B.cancel]])); return true;
    }
    if (flow?.step === "reel" && t) {
      const code = t.match(/^🎞\s*(\S+)\s*·/)?.[1] ?? t;
      const m = items.find((x) => x.kind === "movie" && x.code?.toLowerCase() === code.toLowerCase());
      const fm = m?.url?.match(/^tgfile:(video|doc):(.+)$/);
      if (!m || !fm) { await say("Ro‘yxatdagi tugmalardan birini bosing yoki kino kodini yozing.", kb([[B.cancel]])); return true; }
      if (!(await allow(`bfreel:${id}`, 6, 3600))) { await clearFlow(); await say("Soatiga 6 tagacha reel yasash mumkin. Birozdan keyin urinib ko‘ring.", PANEL); return true; }
      await clearFlow(); await say(`⏳ «${m.title}» uchun reel tayyorlanmoqda… (taxminan 30 soniya)`, PANEL);
      const uname2 = bot.username ?? "bot", mcode = m.code ?? code, mtitle = m.title;
      await bg(async () => {
        const r = await reelFromFileId(token, fm[2], mcode, uname2, `${id}_${Date.now()}`);
        if (!r.ok) {
          await tg(token, "sendMessage", { chat_id: chat, reply_markup: PANEL, text: r.reason === "big" ? "❌ Bu kino 20 MB dan katta — Telegram botga bunday faylni o‘qishga ruxsat bermaydi.\nKichikroq (siqilgan) variantini qo‘shib ko‘ring yoki treyler/qisqa video bilan reel yasang." : `❌ Reel yasab bo‘lmadi: ${r.reason}.` });
          return;
        }
        const up = await tgUpload(token, "sendVideo", { chat_id: chat, caption: `🎬 ${mtitle}\n🔑 Kod: ${mcode}\n👉 https://t.me/${uname2}?start=k${mcode}`.slice(0, 1000), supports_streaming: true }, { field: "video", blob: new Blob([r.file as BlobPart], { type: "video/mp4" }), name: `reel_${mcode}.mp4` });
        await tg(token, "sendMessage", { chat_id: chat, reply_markup: PANEL, text: up.ok ? "✅ Reel tayyor! Yuklab olib Instagram/YouTube’ga joylashingiz mumkin." : "❌ Reelni yuborib bo‘lmadi. Qayta urinib ko‘ring." });
      });
      return true;
    }
    // --- rejalashtirilgan xabar (faqat asosiy egasi, Toshkent vaqti UTC+5) ---
    if (isMain && t === B.later) {
      const pr = await sb(`/rest/v1/bf_sched?select=id&bot_id=eq.${id}&done=eq.false`, { service: true });
      if (pr.ok && ((await pr.json()) as unknown[]).length >= 5) { await say("Kutayotgan rejalar 5 tadan oshmasin. Avval ular yuborilishini kuting.", PANEL); return true; }
      await patchConfig(id, { flow: { step: "later1" } }); await say("⏰ Keyinroq yuboriladigan xabar matnini yozing (1000 belgigacha).", kb([[B.cancel]])); return true;
    }
    if (isMain && flow?.step === "later1" && t) { await patchConfig(id, { flow: { step: "later2", when: t.slice(0, 1000) } }); await say("Qachon yuborilsin? Toshkent vaqti bilan yozing:\n• 18:30 (bugun yoki ertaga)\n• 25.12 09:00", kb([[B.cancel]])); return true; }
    if (isMain && flow?.step === "later2" && t) {
      const tm = t.match(/^(?:(\d{1,2})\.(\d{1,2})\s+)?(\d{1,2}):(\d{2})$/);
      if (!tm || Number(tm[3]) > 23 || Number(tm[4]) > 59) { await say("Vaqtni «18:30» yoki «25.12 09:00» ko‘rinishida yozing.", kb([[B.cancel]])); return true; }
      const nowT = new Date(Date.now() + 5 * 3600000);
      let at = Date.UTC(nowT.getUTCFullYear(), tm[2] ? Number(tm[2]) - 1 : nowT.getUTCMonth(), tm[1] ? Number(tm[1]) : nowT.getUTCDate(), Number(tm[3]), Number(tm[4])) - 5 * 3600000;
      if (at <= Date.now() && !tm[1]) at += 86400000;
      if (at <= Date.now() || at > Date.now() + 60 * 86400000) { await say("Vaqt kelajakda va 60 kun ichida bo‘lishi kerak.", kb([[B.cancel]])); return true; }
      const ins = await sb("/rest/v1/bf_sched", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, send_at: new Date(at).toISOString(), text: String(flow.when ?? "").slice(0, 1000) }) });
      await clearFlow(); await say(ins.ok ? `✅ Rejalashtirildi: ${new Date(at + 5 * 3600000).toISOString().slice(0, 16).replace("T", " ")} (Toshkent).\nBot faollik vaqtida yoki kunlik tekshiruvda yuboradi.` : "Saqlab bo‘lmadi.", PANEL); return true;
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
      if (c2 !== undefined && /^[A-Za-z0-9_-]{1,30}$/.test(c1) && c2) { await say(await saveMovie(media, c2, c1, c3 ?? "", mthumb), PANEL); await annHint(); return true; }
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
      await clearFlow(); await say(res, PANEL); await annHint(); return true;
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

  const sp = t.match(/^\/start(?:@\w+)?\s+([kfudq])([A-Za-z0-9_-]{1,30})$/i);
  const deliverCode = sp && sp[1].toLowerCase() === "k" ? sp[2].toLowerCase() : null;
  const rateCode = sp && "ud".includes(sp[1].toLowerCase()) ? sp[2].toLowerCase() : null;
  const rateV = sp?.[1].toLowerCase() === "d" ? -1 : 1;
  const reqArg = sp && sp[1].toLowerCase() === "q" ? sp[2] : null; // kino so'rovi id
  const favCode = sp && sp[1].toLowerCase() === "f" ? sp[2].toLowerCase() : null;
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
  const special = rateCode || reqArg || lower === "🎲 tasodifiy kino" || lower === B.favs.toLowerCase() || lower === B.cont.toLowerCase();
  const btn = deliverCode || favCode || special ? undefined : buttons.find((b) => b.title.toLowerCase() === lower);
  if (btn) { await say(btn.body || btn.title); return NextResponse.json({ ok: true }); }
  if (appBtn && /^\/app(\s|@|$)/i.test(t)) { await say("Ilovani ochish uchun tugmani bosing 👇", appBtn); return NextResponse.json({ ok: true }); }

  if (isMovie) {
    const movies = items.filter((x) => x.kind === "movie");
    const uname = bot.username, chans = parseChannels(cfg.force_channel);
    const dl = (c: string, p: "k" | "f" | "u" | "d") => (uname ? `https://t.me/${uname}?start=${p}${c}` : null);
    const partNo = (x: { code: string | null }) => Number(x.code?.match(/_(\d+)$/)?.[1] ?? 0);
    const byCode = (c: string) => movies.find((x) => x.code?.toLowerCase() === c);
    // Serial: kodlar 12_1, 12_2 … ; «12» yozilsa 1-qism chiqadi
    const seriesFirst = (c: string) => movies.filter((x) => x.code?.toLowerCase().startsWith(c + "_")).sort((x, y) => partNo(x) - partNo(y))[0];
    if (/^\/(list|kinolar)(\s|@|$)/i.test(t)) { await say(listText(items)); return NextResponse.json({ ok: true }); }

    if (reqArg) {
      const rid = Number(reqArg);
      const rr = Number.isFinite(rid) ? await sb(`/rest/v1/bf_requests?id=eq.${rid}&chat_id=eq.${chat}&bot_id=eq.${id}&sent_at=is.null`, { service: true, method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ sent_at: new Date().toISOString() }) }).catch(() => null) : null;
      const row = rr?.ok ? ((await rr.json().catch(() => [])) as { text: string }[])[0] : undefined;
      if (!row) await say("Bu so‘rov allaqachon yuborilgan yoki topilmadi.");
      else {
        if (cfg.owner_chat) await tg(token, "sendMessage", { chat_id: cfg.owner_chat, text: `🙋 Kino so‘rovi\n\n«${row.text}»\n👤 ${who}\n\nShu kinoni qo‘shsangiz, so‘ragan odamga avtomatik xabar boradi.` });
        await say("✅ So‘rovingiz qabul qilindi. Kino qo‘shilsa, sizga xabar beramiz.");
      }
      return NextResponse.json({ ok: true });
    }
    if (rateCode) {
      const m = byCode(rateCode);
      if (!m?.code) await say("Bu kino topilmadi.");
      else {
        const rr = await sb("/rest/v1/bf_votes?on_conflict=bot_id,chat_id,code", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ bot_id: id, chat_id: chat, code: m.code, v: rateV }) }).catch(() => null);
        const st = await sb("/rest/v1/rpc/bf_movie_rating", { service: true, method: "POST", body: JSON.stringify({ p_bot: id, p_code: m.code }) }).then((x) => (x.ok ? x.json() : null)).catch(() => null) as { up?: number; down?: number } | null;
        await say(rr?.ok ? `${rateV > 0 ? "👍" : "👎"} Bahoyingiz uchun rahmat!${st ? `\n«${m.title}»: 👍 ${st.up ?? 0} · 👎 ${st.down ?? 0}` : ""}` : "Baholab bo‘lmadi, keyinroq urinib ko‘ring.");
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
      const uid = m0.from.id;
      // Hamma kanallar bir vaqtda tekshiriladi; a'zo bo'lgani 90 soniya eslab qolinadi
      const res = await Promise.all(chans.map(async (ch) => {
        const key = `${id}:${uid}:${ch}`;
        if (PROD && (memberCache.get(key) ?? 0) > Date.now()) return "ok";
        const cm = await tg(token, "getChatMember", { chat_id: ch, user_id: uid });
        if (!cm.ok) { await bg(() => log(id, "warn", `Majburiy obuna tekshirilmadi (${ch}): bot kanalda admin emas`)); return "skip"; }
        const okm = ["creator", "administrator", "member", "restricted"].includes(String((cm.result as { status?: string } | undefined)?.status));
        if (okm && PROD) { memberCache.set(key, Date.now() + 90_000); if (memberCache.size > 5000) memberCache.clear(); }
        return okm ? "ok" : "no";
      }));
      chans.forEach((ch, i) => { if (res[i] === "no") missing.push(ch); });
      if (missing.length) {
        const retry = m.code && dl(m.code, "k");
        await say(`🔒 Kinoni ko‘rish uchun avval ${missing.length > 1 ? "kanallarimizga" : "kanalimizga"} a‘zo bo‘ling${retry ? ", so‘ng «✅ Tekshirish» ni bosing" : ", so‘ng kodni qayta yuboring"}.`, { inline_keyboard: [...missing.map((ch) => [{ text: `📢 ${ch}`, url: `https://t.me/${ch.slice(1)}` }]), ...(retry ? [[{ text: "✅ Tekshirish", url: retry }]] : [])] });
        return NextResponse.json({ ok: true });
      }
    }
    if (m?.code && (cfg.premium ?? []).includes(m.code.toLowerCase()) && !isStaff) {
      const vr = await sb(`/rest/v1/bf_vip_list?select=until&bot_id=eq.${id}&chat_id=eq.${chat}&until=gt.${encodeURIComponent(new Date().toISOString())}`, { service: true }).catch(() => null);
      const vip = vr?.ok ? ((await vr.json().catch(() => [])) as unknown[]).length > 0 : false;
      if (!vip) { await say(`💎 «${m.title}» — premium kino.\n\nKo‘rish uchun VIP bo‘lish kerak. Bot egasiga yozing va ID raqamingizni yuboring: ${chat}`); return NextResponse.json({ ok: true }); }
    }
    if (m) {
      await bg(async () => {
        await Promise.all([
          sb("/rest/v1/bf_views", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, code: String(m.code ?? m.title).slice(0, 80), chat_id: chat }) }),
          m.code ? sb(`/rest/v1/bf_subscribers?bot_id=eq.${id}&chat_id=eq.${chat}`, { service: true, method: "PATCH", body: JSON.stringify({ last_code: m.code }) }) : null,
          Math.random() < 0.003 ? sb("/rest/v1/rpc/bf_cleanup", { service: true, method: "POST", body: "{}" }) : null,
        ].map((x) => x?.catch(() => null)));
      });
      // Kino ostidagi zamonaviy tugmalar: keyingi qism, saqlash, ulashish, kanal
      const sm = m.code?.match(/^(.*)_(\d+)$/), nx = sm ? byCode(`${sm[1]}_${Number(sm[2]) + 1}`.toLowerCase()) : undefined;
      const ik: { text: string; url: string }[][] = [];
      if (nx?.code && dl(nx.code, "k")) ik.push([{ text: `⏭ Keyingi qism (${partNo(nx)}-qism)`, url: dl(nx.code, "k")! }]);
      const r3: { text: string; url: string }[] = [];
      if (m.code && dl(m.code, "f")) r3.push({ text: "❤️ Saqlash", url: dl(m.code, "f")! });
      if (uname && m.code) r3.push({ text: "📤 Ulashish", url: `https://t.me/share/url?url=${encodeURIComponent(`https://t.me/${uname}?start=k${m.code}`)}&text=${encodeURIComponent("🎬 " + m.title)}` });
      if (r3.length) ik.push(r3);
      if (m.code && dl(m.code, "u")) ik.push([{ text: "👍 Yoqdi", url: dl(m.code, "u")! }, { text: "👎 Yoqmadi", url: dl(m.code, "d")! }]);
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
          if (th) await bg(() => sb(`/rest/v1/bf_items?id=eq.${m.id}&bot_id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ thumb: th.slice(0, 200) }) }));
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
    let reqMarkup: Record<string, unknown> | undefined;
    if (t.length >= 2 && t.length <= 80 && !t.startsWith("/") && bot.username && (await allow(`bfreq:${id}:${chat}`, 6, 3600))) {
      const ri = await sb("/rest/v1/bf_requests", { service: true, method: "POST", headers: { Prefer: "return=representation" }, body: JSON.stringify({ bot_id: id, chat_id: chat, text: t }) }).catch(() => null);
      const row = ri?.ok ? ((await ri.json().catch(() => [])) as { id: number }[])[0] : undefined;
      if (row) reqMarkup = { inline_keyboard: [[{ text: "🙋 Egasiga so‘rash", url: `https://t.me/${bot.username}?start=q${row.id}` }]] };
    }
    await say(cfg.not_found || "Bunday kino topilmadi 😕 Kodni tekshiring yoki «🎬 Kinolar ro‘yxati» tugmasini bosing.", reqMarkup);
    return NextResponse.json({ ok: true });
  }
  await say(bot.auto_reply || bot.welcome);
  if (cfg.owner_chat && cfg.owner_chat !== chat && (await allow(`bffwd:${id}:${chat}`, 20, 3600))) {
    await tg(token, "sendMessage", { chat_id: cfg.owner_chat, text: `📩 ${who}\n\n${t}\n\n↩️ Javob berish uchun shu xabarga reply qiling.\n#id${chat}`.slice(0, 4000) });
  }
  return NextResponse.json({ ok: true });
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/layout/live-refresh";
import { MovieUpload } from "@/components/forms/movie-upload";
import { SubmitButton } from "@/components/ui/submit-button";
import { applyTemplate, broadcastToSubs, addButton, addCatalogItem, addMovie, deleteItem, saveContent, saveOwnerId, verifyChannel, cancelPayment, deleteMyBot, replaceToken, submitPayment, toggleRun, updateBot } from "@/features/botstudio/actions";
import { ownerCode, BOT_COLS, KINDS, getConfig, miniAppUrl, type BfItem, STATUS_TEXT, UUID, enforceExpiry, fmtDate, getSettings, isLive, leftText, money, type BfBot, type BfPlan } from "@/lib/bf";
import { getCustomer } from "@/lib/customer";
import { count, list } from "@/lib/supabase";

export const metadata: Metadata = { title: "Bot boshqaruvi", robots: { index: false } };
export const dynamic = "force-dynamic";
export const maxDuration = 60;
type Pay = { id: string; plan_name: string; amount: number; status: string; reject_reason: string | null; created_at: string };
const PAY: Record<string, string> = { pending: "⏳ Kutilmoqda", reviewing: "🔎 Tekshirilmoqda", approved: "✅ Tasdiqlandi", rejected: "❌ Rad etildi", cancelled: "Bekor qilindi" };

export default async function BotPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; err?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const c = await getCustomer();
  if (!c || c.blocked || !UUID.test(id)) return notFound();
  await enforceExpiry(c.id);
  const [bot] = await list<BfBot>(`bf_bots?select=${BOT_COLS}&id=eq.${id}&user_id=eq.${c.id}&deleted_at=is.null`, { service: true });
  if (!bot) return notFound();
  const [{ webhook_secret: secretOf } = { webhook_secret: "" }] = await list<{ webhook_secret: string }>(`bf_bots?select=webhook_secret&id=eq.${id}&user_id=eq.${c.id}`, { service: true });
  const [views, items, cfg, logs, pays, plans, s, msgs, m24, m7, subs, subsBlocked] = await Promise.all([
    bot.kind === "movie" ? list<{ message: string }>(`bf_logs?select=message&bot_id=eq.${id}&level=eq.msg&message=like.kino:*&order=created_at.desc&limit=2000`, { service: true }) : Promise.resolve([] as { message: string }[]),
    list<BfItem>(`bf_items?select=*&bot_id=eq.${id}&order=sort.asc,created_at.asc&limit=400`, { service: true }), getConfig(id),
    list<{ id: number; level: string; message: string; created_at: string }>(`bf_logs?select=id,level,message,created_at&bot_id=eq.${id}&level=neq.msg&order=created_at.desc&limit=15`, { service: true }),
    list<Pay>(`bf_payments?select=id,plan_name,amount,status,reject_reason,created_at&bot_id=eq.${id}&order=created_at.desc&limit=8`, { service: true }),
    list<BfPlan>("bf_plans?select=*&active=eq.true&order=sort.asc,price.asc", { service: true }),
    getSettings(), count(`bf_logs?select=id&bot_id=eq.${id}&level=eq.msg&message=eq.xabar`, { service: true }),
    count(`bf_logs?select=id&bot_id=eq.${id}&level=eq.msg&message=eq.xabar&created_at=gte.${new Date(Date.now() - 86400_000).toISOString()}`, { service: true }),
    count(`bf_logs?select=id&bot_id=eq.${id}&level=eq.msg&message=eq.xabar&created_at=gte.${new Date(Date.now() - 7 * 86400_000).toISOString()}`, { service: true }),
    count(`bf_subscribers?select=chat_id&bot_id=eq.${id}`, { service: true }),count(`bf_subscribers?select=chat_id&bot_id=eq.${id}&blocked=eq.true`, { service: true }),
  ]);
  const live = isLive(bot), openPay = pays.some((p) => p.status === "pending" || p.status === "reviewing");
  const end = bot.status === "trial" ? bot.trial_ends_at : bot.paid_until;
  return (
    <section className="section stack">
      <LiveRefresh seconds={30} />
      <Link href="/my-bots" className="link small">← Mening botlarim</Link>
      {sp.ok && <p className="toast" role="status">{sp.ok}</p>}{sp.err && <p className="toast error" role="alert">{sp.err}</p>}
      <div className="card stack">
        <div className="row between"><h1 className="h2">{bot.name}</h1><span className="badge">{bot.running ? "🟢 Ishlayapti" : "⏸ To‘xtagan"}</span></div>
        <p className="muted small">{KINDS[bot.kind] ?? bot.kind}{bot.username ? <> · <a className="link" href={`https://t.me/${bot.username}`} target="_blank" rel="noreferrer">@{bot.username}</a></> : null} · {STATUS_TEXT[bot.status]}</p>
        {bot.status === "pending" && <p>⏳ Admin botingizni tekshirmoqda. Tasdiqlangach 24 soatlik bepul sinov avtomatik boshlanadi.</p>}
        {bot.status === "rejected" && <p role="alert">❌ Bot rad etildi{bot.reject_reason ? `: ${bot.reject_reason}` : ""}.</p>}
        {(bot.status === "trial" || bot.status === "active") && <p><b>{bot.status === "trial" ? "Sinov" : "Obuna"}:</b> {leftText(end)} <span className="muted small">(tugash: {fmtDate(end)})</span></p>}
        {bot.status === "expired" && <p role="alert">⏰ Muddat tugadi, bot to‘xtatilgan. Davom ettirish uchun quyida tarif tanlab to‘lov qiling.</p>}
        <div className="kpis" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))" }}>
          <div className="kpi"><b>{m24}</b><span>Xabar (24 soat)</span></div><div className="kpi"><b>{m7}</b><span>Xabar (7 kun)</span></div>
          <div className="kpi"><b>{msgs}</b><span>Jami xabar</span></div><div className="kpi"><b>{subs - subsBlocked}</b><span>Obunachilar</span></div>
        </div>
        {bot.username && <p className="small">🔗 Bot havolasi: <a className="link" href={`https://t.me/${bot.username}`} target="_blank" rel="noreferrer">t.me/{bot.username}</a> <span className="muted">— shuni mijozlaringizga yuboring</span></p>}
        {live && <form action={toggleRun.bind(null, id)}><SubmitButton className="btn primary">{bot.running ? "⏸ To‘xtatish" : "▶ Ishga tushirish"}</SubmitButton></form>}
      </div>

      {(bot.status === "trial" || bot.status === "active" || bot.status === "expired") && (
        <div className="card stack">
          <h2 className="h3">To‘lov va tariflar</h2>
          {s.pay_info ? <p className="small" style={{ whiteSpace: "pre-wrap" }}><b>To‘lov rekvizitlari:</b>{"\n"}{s.pay_info}</p> : <p className="small muted">To‘lov rekvizitlari hali kiritilmagan — admin bilan bog‘laning.</p>}
          {plans.length === 0 ? <p className="muted small">Hozircha tariflar yo‘q.</p> : openPay ? <p className="small">Oldingi to‘lovingiz tekshirilmoqda.</p> : (
            <form action={submitPayment.bind(null, id)} className="stack">
              {plans.map((p) => <label key={p.id} className="card row" style={{ gap: 10, alignItems: "start" }}><input type="radio" name="plan" value={p.id} required /><span><b>{p.name}</b> — {money(p.price)} / {p.days} kun{p.features.length > 0 && <small className="muted" style={{ display: "block" }}>{p.features.join(" · ")}</small>}</span></label>)}
              <label className="field">To‘lov cheki (JPG/PNG/WebP, 3 MB gacha)<input type="file" name="proof" accept="image/jpeg,image/png,image/webp" required /></label>
              <label className="field">Izoh (ixtiyoriy)<input className="input" name="note" maxLength={300} /></label>
              <SubmitButton className="btn primary">To‘lovni yuborish</SubmitButton>
            </form>)}
          {pays.map((p) => (
            <div key={p.id} className="row between small"><span>{p.plan_name} · {money(p.amount)} · {new Date(p.created_at).toLocaleDateString("uz-UZ")}</span>
              <span>{PAY[p.status]}{p.reject_reason ? ` — ${p.reject_reason}` : ""} {(p.status === "pending" || p.status === "reviewing") && <form action={cancelPayment.bind(null, id, p.id)} style={{ display: "inline" }}><button className="link">bekor qilish</button></form>}</span></div>))}
        </div>)}

      <Content id={id} kind={bot.kind} items={items} cfg={cfg} views={views.map((v) => v.message.slice(5))} secret={ownerCode(secretOf)} />

      <div className="card stack">
        <h2 className="h3">📣 Obunachilarga xabar</h2>
        <p className="small muted">Botga kamida bir marta yozgan foydalanuvchilarga (eng faol 300 tagacha). Soatiga 3 martagacha. Bot ishlab turishi kerak.</p>
        <form action={broadcastToSubs.bind(null, id)} className="stack"><textarea className="input" name="text" placeholder="E’lon matni…" maxLength={1000} required /><div className="row"><SubmitButton className="btn primary" disabled={!bot.running}>Yuborish ({subs - subsBlocked} ta)</SubmitButton><a className="btn" href={`/my-bots/${id}/export`}>⬇ Obunachilar (CSV)</a></div></form>
      </div>

      <form action={updateBot.bind(null, id)} className="card stack">
        <h2 className="h3">Sozlamalar</h2>
        <label className="field">Nomi<input className="input" name="name" defaultValue={bot.name} maxLength={60} required /></label>
        <label className="field">Tavsif<textarea className="input" name="description" defaultValue={bot.description} maxLength={500} /></label>
        <label className="field">Salomlashuv xabari (/start)<textarea className="input" name="welcome" defaultValue={bot.welcome} maxLength={1000} /></label>
        <label className="field">Avtomatik javob (boshqa xabarlarga)<textarea className="input" name="auto_reply" defaultValue={bot.auto_reply} maxLength={1000} placeholder="Bo‘sh qolsa salomlashuv xabari yuboriladi" /></label>
        <SubmitButton className="btn primary" >Saqlash</SubmitButton>
      </form>

      <form action={replaceToken.bind(null, id)} className="card stack">
        <h2 className="h3">Tokenni yangilash</h2>
        <p className="small muted">BotFather’da token yangilangan bo‘lsa, yangisini kiriting (faqat shu botniki). Joriy token hech qachon ko‘rsatilmaydi.</p>
        <input className="input" type="password" name="token" placeholder="Yangi token" autoComplete="off" required />
        <SubmitButton className="btn">Yangilash</SubmitButton>
      </form>

      <div className="card stack"><h2 className="h3">Oxirgi hodisalar</h2>
        {logs.length === 0 ? <p className="muted small">Hali hodisa yo‘q.</p> : logs.map((l) => <div key={l.id} className="small row between"><span>{l.level === "error" ? "🔴" : l.level === "warn" ? "🟠" : "⚪"} {l.message}</span><span className="muted">{fmtDate(l.created_at)}</span></div>)}
      </div>

      <form action={deleteMyBot.bind(null, id)} className="card stack">
        <h2 className="h3">Botni o‘chirish</h2>
        <p className="small muted">Webhook o‘chiriladi, bot to‘xtaydi. Tasdiqlash uchun bot nomini yozing: <b>{bot.name}</b></p>
        <input className="input" name="confirm" autoComplete="off" required />
        <SubmitButton className="btn danger">O‘chirish</SubmitButton>
      </form>
    </section>
  );
}

function Content({ id, kind, items, cfg, views, secret }: { id: string; kind: string; items: BfItem[]; cfg: { app_title?: string; app_about?: string; app_contact?: string; not_found?: string; force_channel?: string; owner_chat?: number; movie_mode?: string; movie_channel?: string; channel_ok?: boolean; channel_title?: string }; views: string[]; secret: string }) {
  const top = Object.entries(views.reduce<Record<string, number>>((a, v) => ((a[v] = (a[v] ?? 0) + 1), a), {})).sort((x, y) => y[1] - x[1]).slice(0, 5);
  const of = (k: BfItem["kind"]) => items.filter((x) => x.kind === k);
  const del = (x: BfItem) => <form action={deleteItem.bind(null, id, x.id)}><button className="link small">o‘chirish</button></form>;
  return (
    <div className="card stack">
      <h2 className="h3">Bot mazmuni va sozlash</h2>
      <p className="small muted">Sinov paytida ham, tasdiqdan oldin ham sozlashingiz mumkin. O‘zgarishlar bot ishlayotgan bo‘lsa darhol kuchga kiradi.</p>

      <div className="card stack small" style={{ gap: 6 }}>
        <b>👤 Bot egasi — Telegram ID</b>
        <span>O‘z Telegram ID raqamingizni yozing. Shundan so‘ng botingiz sizni egasi deb taniydi: <code>/start</code> → «🛠 Egasi paneli» chiqadi, yangi obunachi va xabarlar sizga keladi. Kod yozish shart emas.</span>
        <span className="muted">ID ni bilmasangiz: botingizga <code>/id</code> deb yozing yoki Telegram’da @userinfobot ga <code>/start</code> yuboring.</span>
        <form action={saveOwnerId.bind(null, id)} className="row" style={{ flexWrap: "wrap" }}>
          <input className="input" name="owner_id" inputMode="numeric" pattern="[0-9]{5,15}" defaultValue={cfg.owner_chat ?? ""} placeholder="Masalan: 123456789" style={{ flex: 1, minWidth: 180 }} required />
          <button className="btn primary">Saqlash</button>
        </form>
        {cfg.owner_chat ? <b>✅ Egasi ulangan: {cfg.owner_chat}</b> : <span className="muted">⬜ Hali ulanmagan</span>}
      </div>

      {kind === "movie" && (<>
        <h3 className="small"><b>🎬 Kinolar ({of("movie").length})</b></h3>
        <p className="small muted">Foydalanuvchi botga <b>kod</b> (yoki kino nomi) yozadi — bot kinoni yuboradi. Kinoni yuborish uchun: kinoni o‘z Telegram kanalingizga joylang, <b>botni o‘sha kanalga administrator qiling</b> va post havolasini (masalan <code>https://t.me/kanalim/12</code>) qo‘ying. Bot uni foydalanuvchiga nusxalab yuboradi. Havola qo‘ymasangiz, faqat nom va tavsif yuboriladi.</p>
        <div className="card stack small" style={{ gap: 4 }}>
          <b>✅ Tayyorlik</b>
          <span>{cfg.channel_ok ? "✅" : "⬜"} Kino kanali ulangan, bot admin ({cfg.channel_title ?? cfg.movie_channel ?? "—"})</span><span>{cfg.owner_chat ? "✅" : "⬜"} Egasi ID kiritilgan (bot panelini boshqarish uchun)</span><span>{of("movie").length ? "✅" : "⬜"} Kamida 1 kino qo‘shilgan ({of("movie").length})</span>
          <span>{cfg.force_channel ? "✅" : "⬜"} Majburiy obuna kanali (ixtiyoriy)</span><span>{cfg.movie_mode ? "✅" : "⬜"} Ish rejimi tanlangan</span>
        </div>
        <div className="card stack small" style={{ gap: 6 }}>
          <b>📢 1-qadam: kino kanalini ulang</b>
          <span>Kinolar shu kanalda saqlanadi. Kanal yarating (ochiq/public), <b>botni kanalga administrator qiling</b> (xabar joylash huquqi bilan), kanal nomini yozing va «Tekshirish» ni bosing. Tasdiqlangach kino joylash bo‘limi ochiladi.</span>
          <form action={verifyChannel.bind(null, id)} className="row" style={{ flexWrap: "wrap" }}>
            <input className="input" name="movie_channel" defaultValue={cfg.movie_channel ?? ""} placeholder="@kino_kanalim" maxLength={60} style={{ flex: 1, minWidth: 200 }} required />
            <button className="btn primary">Tekshirish</button>
          </form>
          {cfg.channel_ok ? <b>✅ Bot «{cfg.channel_title ?? cfg.movie_channel}» kanalida administrator — kino joylash ochiq.</b> : <span className="muted">🔒 Hali tasdiqlanmagan — kino joylash yopiq.</span>}
        </div>
        <form action={saveContent.bind(null, id)} className="stack">
          <label className="field">Bot ish rejimi
            <select className="input" name="movie_mode" defaultValue={cfg.movie_mode ?? "menu"}>
              <option value="menu">⌨️ Menyu tugmalari — kod yoki nom yoziladi, tugmalar chiqadi</option>
              <option value="miniapp">📱 Mini App — Telegram ichida ochiladigan kinolar katalogi (qidiruv bilan)</option>
            </select></label>
          <p className="small muted">Ikkala rejimda ham kod bilan kino chiqadi va majburiy obuna ishlaydi. Mini App VITRINO tizimida ochiladi va «⚡ VITRINO.UZ» belgisi chiqadi.</p>
          <button className="btn sm" style={{ alignSelf: "start" }}>Rejimni saqlash</button></form>
        <form action={saveContent.bind(null, id)} className="stack"><label className="field">🔒 Majburiy obuna kanallari (ixtiyoriy, 3 tagacha)<input className="input" name="force_channel" defaultValue={cfg.force_channel ?? ""} placeholder="@kanal1, @kanal2" maxLength={120} /></label>
          <p className="small muted">Botni har bir kanalga <b>administrator</b> qiling. (Botning o‘zidan ham sozlash mumkin: 🛠 Egasi paneli → 🔒 Majburiy obuna.) Foydalanuvchi a’zo bo‘lmasa, kino yuborilmaydi va kanalga o‘tish tugmasi chiqadi.</p><button className="btn sm" style={{ alignSelf: "start" }}>Saqlash</button></form>
        {views.length > 0 && <div className="card stack small" style={{ gap: 4 }}><b>📊 Kino statistikasi — {views.length} ta ko‘rish (oxirgi 2000)</b>{top.map(([k, n]) => <span key={k}>{k} — {n} marta</span>)}</div>}
        {cfg.channel_ok ? (<>
          <MovieUpload id={id} />
        <div className="card stack small" style={{ gap: 6 }}>
          <b>🎥 Katta kinolar (50 MB dan ortiq): botning o‘ziga yuboring</b>
          <span>1) Yuqorida egasi ID kiritilgan bo‘lsin {cfg.owner_chat ? <b>— ✅</b> : <span className="muted">(hali yo‘q)</span>}, so‘ng botda <code>/start</code> → «🛠 Egasi paneli» → «➕ Kino qo‘shish».</span>
          <span>2) Kino videosini botga yuboring, sarlavhaga <code>kod | nom | tavsif</code> yozing (kod ixtiyoriy). Bot uni o‘zida saqlaydi va kod yozilganda yuboradi.</span>
        </div>
        <form action={addMovie.bind(null, id)} className="stack">
          <div className="row" style={{ flexWrap: "wrap" }}>
            <input className="input" name="code" placeholder="Kod (bo‘sh = avtomatik 1,2,3…)" style={{ maxWidth: 200 }} maxLength={30} />
            <input className="input" name="title" placeholder="Kino nomi" required maxLength={80} style={{ flex: 1, minWidth: 160 }} />
          </div>
          <input className="input" name="url" placeholder="Yoki kanal posti havolasi: https://t.me/kanalim/12" maxLength={480} />
          <textarea className="input" name="body" placeholder="Qisqa tavsif (ixtiyoriy)" maxLength={500} />
          <button className="btn primary" style={{ alignSelf: "start" }}>+ Kino qo‘shish</button>
        </form>
        </>) : <p className="small muted">🔒 Kino joylash yopiq: avval yuqorida kanalni tasdiqlang.</p>}
        {of("movie").map((x) => <div key={x.id} className="row between small"><span><b>{x.code}</b> — {x.title}{x.url ? " 🔗" : ""}</span>{del(x)}</div>)}
        <form action={saveContent.bind(null, id)} className="stack"><label className="field">Kino topilmaganda javob<input className="input" name="not_found" defaultValue={cfg.not_found ?? ""} maxLength={300} placeholder="Bunday kino topilmadi. Kodni tekshiring." /></label><button className="btn sm" style={{ alignSelf: "start" }}>Saqlash</button></form>
      </>)}

      {kind === "miniapp" && (<>
        <h3 className="small"><b>📱 Mini App ({of("item").length} ta mahsulot/xizmat)</b></h3>
        <p className="small muted">Botingizda chat pastida <b>«Ochish»</b> tugmasi paydo bo‘ladi va /start da «Ilovani ochish» tugmasi chiqadi. Ilova manzili: <code>{miniAppUrl(id)}</code></p>
        {of("item").length === 0 && <div className="row small" style={{ flexWrap: "wrap" }}><b>⚡ Tayyor shablon:</b>{([["shop", "🛍 Do‘kon"], ["food", "🍽 Restoran"], ["service", "🛠 Xizmatlar"]] as const).map(([k, l]) => <form key={k} action={applyTemplate.bind(null, id, k)}><button className="btn sm">{l}</button></form>)}</div>}
        <form action={saveContent.bind(null, id)} className="stack">
          <input className="input" name="app_title" defaultValue={cfg.app_title ?? ""} placeholder="Ilova sarlavhasi" maxLength={60} />
          <textarea className="input" name="app_about" defaultValue={cfg.app_about ?? ""} placeholder="Qisqa tanishtiruv" maxLength={600} />
          <input className="input" name="app_contact" defaultValue={cfg.app_contact ?? ""} placeholder="«Bog‘lanish» havolasi: https://t.me/username" maxLength={200} />
          <button className="btn sm" style={{ alignSelf: "start" }}>Saqlash</button>
        </form>
        <form action={addCatalogItem.bind(null, id)} className="stack">
          <div className="row" style={{ flexWrap: "wrap" }}><input className="input" name="title" placeholder="Nomi" required maxLength={80} style={{ flex: 1, minWidth: 160 }} /><input className="input" name="price" placeholder="Narx (masalan 50 000 so‘m)" maxLength={40} style={{ maxWidth: 220 }} /></div>
          <input className="input" name="url" placeholder="Rasm havolasi (https://…, ixtiyoriy)" maxLength={480} />
          <textarea className="input" name="body" placeholder="Tavsif (ixtiyoriy)" maxLength={500} />
          <button className="btn primary" style={{ alignSelf: "start" }}>+ Katalogga qo‘shish</button>
        </form>
        {of("item").map((x) => <div key={x.id} className="row between small"><span><b>{x.title}</b>{x.price ? ` — ${x.price}` : ""}</span>{del(x)}</div>)}
      </>)}

      <h3 className="small"><b>⌨️ Menyu tugmalari ({of("button").length}/20)</b></h3>
      <p className="small muted">Bot chatida tugma sifatida chiqadi. Foydalanuvchi bossa, siz yozgan javob yuboriladi (narxlar, manzil, aloqa va h.k.).</p>
      <form action={addButton.bind(null, id)} className="stack">
        <input className="input" name="title" placeholder="Tugma nomi (masalan: 📍 Manzil)" required maxLength={30} />
        <textarea className="input" name="body" placeholder="Bosilganda yuboriladigan javob" required maxLength={1000} />
        <button className="btn" style={{ alignSelf: "start" }}>+ Tugma qo‘shish</button>
      </form>
      {of("button").map((x) => <div key={x.id} className="row between small"><span><b>{x.title}</b> → {x.body.slice(0, 50)}{x.body.length > 50 ? "…" : ""}</span>{del(x)}</div>)}
    </div>
  );
}

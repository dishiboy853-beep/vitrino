import { SubmitButton } from "@/components/ui/submit-button";
import { addBot, broadcast, deleteBot, reconnectBot, setAdminChat, testBot, toggleBot } from "@/features/bots/actions";
import { requireAdmin } from "@/lib/auth";
import { count } from "@/lib/supabase";
import { getBots } from "@/lib/telegram";

export default async function BotsPage({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const bots = await getBots(false);
  const subs = new Map(await Promise.all(bots.map(async (b) => [b.id, await count(`telegram_subscribers?select=chat_id&bot_id=eq.${b.id}`, { service: true })] as const)));
  const hooks = new Map(await Promise.all(bots.map(async (b) => {
    const r = await fetch(`https://api.telegram.org/bot${b.token}/getWebhookInfo`, { signal: AbortSignal.timeout(5000) }).then((x) => x.json()).catch(() => null) as { result?: { url?: string; last_error_message?: string } } | null;
    return [b.id, r?.result] as const;
  })));
  const envBot = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_ADMIN_CHAT_ID);
  return (
    <div className="stack page">
      <h1 className="h2">Telegram botlar</h1>
      <p className="small"><a className="link" href="/admin/bot-orders">🏭 Bot Factory — mijoz botlari, to‘lovlar, tariflar →</a></p>
      <p className="muted">Bir nechta bot ulang. Yangi buyurtma va mijoz xabarlari adminning chatiga boradi; mijozlar botda <b>/status</b>, <b>/watch</b> buyruqlaridan foydalanadi.</p>
      {sp.ok && <p className="toast" role="status">{sp.ok}</p>}
      {sp.err && <p className="toast error" role="alert">{sp.err}</p>}
      {envBot && <p className="small muted">ℹ️ .env dagi eski bot ham xabar yuboradi. Uni shu yerga qo‘shsangiz, ikki marta xabar kelmasligi uchun Vercel’dan TELEGRAM_BOT_TOKEN ni olib tashlang.</p>}

      {bots.map((b) => (
        <article key={b.id} className="card stack">
          <div className="row between"><b>{b.name} {b.username && <span className="muted">@{b.username}</span>}</b><span className="badge">{b.is_active ? "Faol" : "To‘xtatilgan"}</span></div>
          <p className="small muted">Obunachilar: {subs.get(b.id) ?? 0} · Webhook: {hooks.get(b.id)?.url ? "ulangan ✅" : "ulanmagan ⚠️"}{hooks.get(b.id)?.last_error_message ? ` · Oxirgi xato: ${hooks.get(b.id)!.last_error_message}` : ""}</p>
          <form action={setAdminChat.bind(null, b.id)} className="row">
            <input className="input" style={{ maxWidth: 240 }} name="admin_chat_id" defaultValue={b.admin_chat_id ?? ""} placeholder="Admin Chat ID (botga /id yozing)" inputMode="numeric" />
            <SubmitButton className="btn sm">Saqlash</SubmitButton>
          </form>
          <div className="row">
            <form action={testBot.bind(null, b.id)}><SubmitButton className="btn sm">Test xabar</SubmitButton></form>
            <form action={reconnectBot.bind(null, b.id)}><SubmitButton className="btn sm">Qayta ulash</SubmitButton></form>
            <form action={toggleBot.bind(null, b.id)}><SubmitButton className="btn sm">{b.is_active ? "To‘xtatish" : "Yoqish"}</SubmitButton></form>
            <form action={deleteBot.bind(null, b.id)}><SubmitButton className="btn sm danger">O‘chirish</SubmitButton></form>
          </div>
          <form action={broadcast.bind(null, b.id)} className="stack">
            <label className="field">Obunachilarga ommaviy xabar<textarea name="text" maxLength={3500} placeholder="E’lon matni..." /></label>
            <SubmitButton className="btn sm primary" style={{ alignSelf: "start" }}>Yuborish</SubmitButton>
          </form>
        </article>
      ))}
      {bots.length === 0 && <p className="empty">Hozircha bot qo‘shilmagan.</p>}

      <form action={addBot} className="card stack">
        <h2 className="h3">Yangi bot qo‘shish</h2>
        <label className="field">Nomi<input name="name" maxLength={60} placeholder="Asosiy bot" /></label>
        <label className="field">Bot tokeni (@BotFather dan)<input name="token" type="password" required autoComplete="off" placeholder="123456789:AA..." /></label>
        <label className="field">Admin Chat ID (ixtiyoriy, keyin ham kiritsa bo‘ladi)<input name="admin_chat_id" inputMode="numeric" /></label>
        <p className="small muted">Token bazada faqat serverga ochiq saqlanadi va bu sahifada qayta ko‘rsatilmaydi.</p>
        <SubmitButton className="btn primary" style={{ alignSelf: "start" }}>Qo‘shish va ulash</SubmitButton>
      </form>
    </div>
  );
}

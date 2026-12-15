"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { BOT_COLS, UUID, audit, decrypt, getSettings, hookOff, hookOn, log, notify, type BfBot } from "@/lib/bf";
import { sb } from "@/lib/supabase";

const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const done = (m: string, err = false): never => { revalidatePath("/admin/bot-orders"); return redirect(`/admin/bot-orders?${err ? "err" : "ok"}=${encodeURIComponent(m)}`); };
const patch = (table: string, id: string, body: Record<string, unknown>) => sb(`/rest/v1/${table}?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify(body) });

async function load(id: string) {
  if (!UUID.test(id)) return null;
  const r = await sb(`/rest/v1/bf_bots?select=${BOT_COLS},token_enc,webhook_secret&id=eq.${id}&deleted_at=is.null`, { service: true });
  const [b] = r.ok ? ((await r.json()) as (BfBot & { token_enc: string; webhook_secret: string })[]) : [];
  return b ? { b, token: decrypt(b.token_enc) } : null;
}

// Tasdiqlash = 24 soatlik sinovni boshlash (vaqt serverda yoziladi, mijoz o'zgartira olmaydi).
export async function approveBot(id: string) {
  const a = await requireAdmin(); const o = await load(id);
  if (!o || o.b.status !== "pending") return done("Bot topilmadi yoki allaqachon ko‘rib chiqilgan.", true);
  if (!o.token) return done("Token o‘qilmadi.", true);
  const s = await getSettings();
  const r = await hookOn(o.b, o.token, o.b.webhook_secret);
  if (!r.ok) { await log(id, "error", "Webhook ulanmadi (admin tasdiqlashida)"); return done("Telegram webhook’ni ulamadi: token yaroqsiz yoki sayt manzili (NEXT_PUBLIC_SITE_URL) noto‘g‘ri.", true); }
  const now = new Date();
  await patch("bf_bots", id, { status: "trial", running: true, trial_started_at: now.toISOString(), trial_ends_at: new Date(now.getTime() + s.trial_hours * 3600_000).toISOString(), warned_at: null, reject_reason: null });
  await log(id, "info", `Admin tasdiqladi. ${s.trial_hours} soatlik sinov boshlandi`);
  await notify(o.b.user_id, `«${o.b.name}»: sinov boshlandi`, `${s.trial_hours} soat bepul sinov. Bot ishga tushdi.`, `/my-bots/${id}`);
  await audit(a.id, "bf_approve", id); done("Bot tasdiqlandi, sinov boshlandi.");
}
export async function rejectBot(id: string, form: FormData) {
  const a = await requireAdmin(); const o = await load(id);
  const reason = text(form, "reason", 300);
  if (!o || o.b.status !== "pending") return done("Bot topilmadi.", true);
  if (reason.length < 3) return done("Rad etish sababini yozing.", true);
  await patch("bf_bots", id, { status: "rejected", running: false, reject_reason: reason });
  await log(id, "warn", "Admin rad etdi"); await notify(o.b.user_id, `«${o.b.name}» rad etildi`, reason, `/my-bots/${id}`);
  await audit(a.id, "bf_reject", id); done("Bot rad etildi.");
}
export async function adminToggle(id: string) {
  const a = await requireAdmin(); const o = await load(id);
  if (!o) return done("Bot topilmadi.", true);
  if (o.b.running) {
    if (o.token) await hookOff(o.token);
    await patch("bf_bots", id, { running: false }); await log(id, "info", "Admin botni to‘xtatdi");
    await notify(o.b.user_id, `«${o.b.name}» to‘xtatildi`, "Admin tomonidan to‘xtatildi.", `/my-bots/${id}`);
    await audit(a.id, "bf_stop", id); return done("Bot to‘xtatildi.");
  }
  const live = (o.b.status === "trial" && new Date(o.b.trial_ends_at ?? 0) > new Date()) || (o.b.status === "active" && new Date(o.b.paid_until ?? 0) > new Date());
  if (!live) return done("Muddat tugagan: avval sinovni uzaytiring yoki to‘lovni tasdiqlang.", true);
  if (!o.token || !(await hookOn(o.b, o.token, o.b.webhook_secret)).ok) return done("Webhook ulanmadi.", true);
  await patch("bf_bots", id, { running: true }); await log(id, "info", "Admin botni ishga tushirdi");
  await notify(o.b.user_id, `«${o.b.name}» ishga tushdi`, "", `/my-bots/${id}`); await audit(a.id, "bf_start", id); done("Bot ishga tushdi.");
}
export async function extendTrial(id: string, form: FormData) {
  const a = await requireAdmin(); const o = await load(id);
  const hours = Math.min(168, Math.max(1, Number(text(form, "hours", 4)) || 0));
  if (!o || !["trial", "expired"].includes(o.b.status) || o.b.paid_until) return done("Sinovni faqat sinov/tugagan holatdagi bot uchun uzaytirish mumkin.", true);
  if (!o.token || !(await hookOn(o.b, o.token, o.b.webhook_secret)).ok) return done("Webhook ulanmadi.", true);
  const base = o.b.status === "trial" && o.b.trial_ends_at && new Date(o.b.trial_ends_at) > new Date() ? new Date(o.b.trial_ends_at).getTime() : Date.now();
  await patch("bf_bots", id, { status: "trial", running: true, trial_ends_at: new Date(base + hours * 3600_000).toISOString(), warned_at: null });
  await log(id, "info", `Admin sinovni ${hours} soatga uzaytirdi`); await notify(o.b.user_id, `«${o.b.name}»: sinov uzaytirildi`, `+${hours} soat`, `/my-bots/${id}`);
  await audit(a.id, "bf_extend", id); done(`Sinov ${hours} soatga uzaytirildi.`);
}
export async function adminDelete(id: string) {
  const a = await requireAdmin(); const o = await load(id);
  if (!o) return done("Bot topilmadi.", true);
  if (o.token) await hookOff(o.token);
  await patch("bf_bots", id, { deleted_at: new Date().toISOString(), running: false });
  await notify(o.b.user_id, `«${o.b.name}» o‘chirildi`, "Admin tomonidan o‘chirildi.", "/my-bots"); await audit(a.id, "bf_delete", id); done("Bot o‘chirildi.");
}

export async function reviewPayment(id: string, decision: "approve" | "reject" | "reviewing", form: FormData) {
  const a = await requireAdmin();
  if (!UUID.test(id)) return done("Noto‘g‘ri to‘lov.", true);
  const pr = await sb(`/rest/v1/bf_payments?select=*&id=eq.${id}`, { service: true });
  const [p] = pr.ok ? ((await pr.json()) as { id: string; bot_id: string; user_id: string; plan_days: number; plan_name: string; status: string }[]) : [];
  if (!p || !["pending", "reviewing"].includes(p.status)) return done("To‘lov topilmadi yoki allaqachon ko‘rib chiqilgan.", true);
  if (decision === "reviewing") { await patch("bf_payments", id, { status: "reviewing" }); return done("Tekshirilmoqda deb belgilandi."); }
  const o = await load(p.bot_id);
  if (decision === "reject") {
    const reason = text(form, "reason", 300);
    if (reason.length < 3) return done("Rad etish sababini yozing.", true);
    await patch("bf_payments", id, { status: "rejected", reject_reason: reason, reviewed_at: new Date().toISOString() });
    await notify(p.user_id, "To‘lov rad etildi", reason, `/my-bots/${p.bot_id}`); await audit(a.id, "bf_pay_reject", id); return done("To‘lov rad etildi.");
  }
  if (!o) return done("Bot o‘chirilgan.", true);
  if (!o.token) return done("Bot tokeni o‘qilmadi.", true);
  const r = await hookOn(o.b, o.token, o.b.webhook_secret);
  if (!r.ok) return done("Webhook ulanmadi, to‘lov tasdiqlanmadi.", true);
  const base = o.b.status === "active" && o.b.paid_until && new Date(o.b.paid_until) > new Date() ? new Date(o.b.paid_until).getTime() : Date.now();
  await patch("bf_bots", p.bot_id, { status: "active", running: true, paid_until: new Date(base + p.plan_days * 86400_000).toISOString(), warned_at: null });
  await patch("bf_payments", id, { status: "approved", reviewed_at: new Date().toISOString() });
  await log(p.bot_id, "info", `To‘lov tasdiqlandi: ${p.plan_name}`);
  await notify(p.user_id, "To‘lov tasdiqlandi ✅", `«${o.b.name}» faollashtirildi (${p.plan_days} kun).`, `/my-bots/${p.bot_id}`);
  await audit(a.id, "bf_pay_approve", id); done("To‘lov tasdiqlandi, bot faollashdi.");
}

export async function savePlan(form: FormData) {
  const a = await requireAdmin();
  const id = text(form, "id", 40), name = text(form, "name", 60), price = Math.round(Number(text(form, "price", 12))), days = Math.round(Number(text(form, "days", 5)));
  const features = text(form, "features", 600).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 12);
  if (name.length < 2 || !Number.isFinite(price) || price < 0 || !Number.isFinite(days) || days < 1 || days > 3650) return done("Tarif ma’lumotlari noto‘g‘ri.", true);
  const body = { name, price, days, features, active: form.get("active") === "on", sort: Math.round(Number(text(form, "sort", 4))) || 0 };
  const res = UUID.test(id) ? await patch("bf_plans", id, body) : await sb("/rest/v1/bf_plans", { service: true, method: "POST", body: JSON.stringify(body) });
  if (!res.ok) return done("Tarif saqlanmadi. 0010 SQL ishga tushirilganini tekshiring.", true);
  await audit(a.id, "bf_plan_save", id || name); done("Tarif saqlandi.");
}
export async function deletePlan(id: string) {
  const a = await requireAdmin(); if (!UUID.test(id)) return;
  await sb(`/rest/v1/bf_plans?id=eq.${id}`, { service: true, method: "DELETE" }); await audit(a.id, "bf_plan_delete", id); done("Tarif o‘chirildi.");
}
export async function saveBfSettings(form: FormData) {
  const a = await requireAdmin();
  const value = { trial_hours: Math.min(720, Math.max(1, Math.round(Number(text(form, "trial_hours", 4))) || 24)), max_bots: Math.min(50, Math.max(1, Math.round(Number(text(form, "max_bots", 3))) || 3)), pay_info: text(form, "pay_info", 1000) };
  const res = await sb("/rest/v1/site_settings?on_conflict=key,scope", { service: true, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: "bf", scope: "published", value, updated_at: new Date().toISOString() }) });
  if (!res.ok) return done("Sozlamalar saqlanmadi.", true);
  await audit(a.id, "bf_settings", "bf"); done("Sozlamalar saqlandi.");
}


export async function grantDays(id: string, form: FormData) {
  const a = await requireAdmin();
  const o = await load(id);
  const days = Math.min(365, Math.max(1, Math.round(Number(text(form, "days", 4)) || 0)));

  if (!o || ["pending", "rejected"].includes(o.b.status)) {
    return done("Bot topilmadi yoki bu botga kun qo‘shib bo‘lmaydi.", true);
  }
  if (!o.token) return done("Bot tokeni o‘qilmadi.", true);

  const r = await hookOn(o.b, o.token, o.b.webhook_secret);
  if (!r.ok) return done("Telegram webhook ulanmagan. Bot faollashtirilmadi.", true);

  const current = o.b.status === "active" && o.b.paid_until &&
    new Date(o.b.paid_until).getTime() > Date.now()
      ? new Date(o.b.paid_until).getTime()
      : Date.now();

  const until = new Date(current + days * 86400_000).toISOString();

  await patch("bf_bots", id, {
    status: "active",
    running: true,
    paid_until: until,
    warned_at: null
  });

  await log(id, "info", `Admin bot muddatiga ${days} kun qo‘shdi`);
  await notify(o.b.user_id, `«${o.b.name}»: muddat uzaytirildi`,
    `Admin hisobingizga ${days} kun qo‘shdi.`, `/my-bots/${id}`);
  await audit(a.id, "bf_grant_days", id);
  done(`Bot muddatiga ${days} kun qo‘shildi.`);
}

export async function announce(form: FormData) {
  const a = await requireAdmin();
  const title = text(form, "title", 100);
  const body = text(form, "body", 300);
  const group = text(form, "group", 20);

  if (title.length < 3) return done("E’lon sarlavhasini to‘g‘ri kiriting.", true);
  if (!["", "trial", "active", "expired"].includes(group)) {
    return done("E’lon guruhi noto‘g‘ri.", true);
  }

  const res = await sb(
    "/rest/v1/bf_bots?select=user_id,status&deleted_at=is.null",
    { service: true }
  );

  if (!res.ok) return done("Mijozlar ro‘yxatini olib bo‘lmadi.", true);

  const rows = await res.json() as { user_id: string; status: string }[];
  const users = [...new Set(
    rows.filter((r) => !group || r.status === group).map((r) => r.user_id)
  )];

  if (!users.length) return done("Tanlangan guruhda mijoz topilmadi.", true);

  await Promise.all(users.map((userId) =>
    notify(userId, title, body, "/my-bots")
  ));

  await audit(a.id, "bf_announce", group || "all");
  done(`E’lon ${users.length} ta mijozga yuborildi.`);
}

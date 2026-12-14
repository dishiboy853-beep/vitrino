import "server-only";
import { SUPABASE_URL, sb } from "./supabase";

export type Check = { name: string; ok: boolean | null; detail: string; fix?: string };

const TABLES: [string, string][] = [
  ["services", "0001_schema.sql"], ["projects", "0001_schema.sql"], ["media_items", "0001_schema.sql"], ["orders", "0001_schema.sql"], ["clients", "0001_schema.sql"],
  ["rate_limits", "0001_schema.sql"], ["tasks", "0001_schema.sql"], ["finance_records", "0001_schema.sql"], ["client_notes", "0001_schema.sql"], ["audit_logs", "0001_schema.sql"],
  ["blocked_users", "0005_customers.sql"], ["favorites", "0006_features.sql"], ["order_messages", "0006_features.sql"],
  ["telegram_bots", "0006_features.sql"], ["telegram_subscribers", "0006_features.sql"], ["order_watchers", "0006_features.sql"],
  ["factory_bots", "0008_bot_factory.sql"], ["factory_bot_events", "0008_bot_factory.sql"],
];

export async function runHealth(): Promise<Check[]> {
  const out: Check[] = [];
  const env = (name: string, ok: boolean, detail: string, fix?: string) => out.push({ name, ok, detail, fix });
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  env("NEXT_PUBLIC_SUPABASE_URL", /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(SUPABASE_URL), SUPABASE_URL ? SUPABASE_URL.replace(/^(https:\/\/[a-z0-9]{4}).*(\.supabase\.co)$/, "$1…$2") : "yo‘q", "https://XXXX.supabase.co ko‘rinishida, oxirida yo‘l (/rest/v1) bo‘lmasin");
  env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", Boolean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY), process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ? "bor" : "yo‘q", "Supabase → Settings → API Keys → Publishable");
  env("SUPABASE_SERVICE_ROLE_KEY", Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY), process.env.SUPABASE_SERVICE_ROLE_KEY ? "bor" : "yo‘q", "Vercel → Environment Variables (Secret key)");
  env("NEXT_PUBLIC_SITE_URL", /^https:\/\/[^/]+$/.test(site) || (process.env.NODE_ENV !== "production" && /^http:\/\/localhost/.test(site)), site || "yo‘q", "Aniq https://vitrino-nine.vercel.app (oxirida / bo‘lmasin). O‘zgartirgach Redeploy.");

  // Supabase Auth sozlamalari (Google yoqilganmi, ro'yxatdan o'tish ochiqmi)
  try {
    const res = await sb("/auth/v1/settings");
    if (res.ok) {
      const j = (await res.json()) as { external?: Record<string, boolean>; disable_signup?: boolean };
      out.push({ name: "Google provayder (Supabase)", ok: Boolean(j.external?.google), detail: j.external?.google ? "yoqilgan" : "o‘chiq", fix: "Supabase → Authentication → Sign In / Providers → Google → yoqing" });
      out.push({ name: "Yangi foydalanuvchilar qo‘shilishi", ok: !j.disable_signup, detail: j.disable_signup ? "o‘chirilgan — mijozlar kira olmaydi" : "yoqilgan", fix: "Supabase → Authentication → Sign In / Providers → 'Allow new users to sign up' ni yoqing" });
    } else out.push({ name: "Supabase Auth", ok: false, detail: `javob ${res.status}`, fix: "URL va Publishable kalitni tekshiring" });
  } catch { out.push({ name: "Supabase Auth", ok: false, detail: "ulanib bo‘lmadi", fix: "NEXT_PUBLIC_SUPABASE_URL ni tekshiring" }); }

  // Jadvallar (service kaliti bilan)
  const results = await Promise.all(TABLES.map(async ([t, file]) => {
    try { const r = await sb(`/rest/v1/${t}?select=*&limit=1`, { service: true }); return [t, file, r.ok, r.status] as const; }
    catch { return [t, file, false, 0] as const; }
  }));
  for (const [t, file, ok, status] of results) out.push({ name: `Jadval: ${t}`, ok, detail: ok ? "bor" : status === 401 || status === 403 ? "ruxsat yo‘q (service kaliti)" : "topilmadi", fix: ok ? undefined : `${file} ni Supabase SQL Editor'da ishga tushiring` });
  env("OPENAI_API_KEY (BOT FACTORY AI)", Boolean(process.env.OPENAI_API_KEY), process.env.OPENAI_API_KEY ? "bor" : "yo‘q — botlar AI javob bera olmaydi", "Vercel → Environment Variables → OPENAI_API_KEY (server secret), so‘ng Redeploy");
  return out;
}

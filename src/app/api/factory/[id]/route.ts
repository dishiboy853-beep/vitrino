import { timingSafeEqual } from "node:crypto";
import { allow } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { send } from "@/lib/telegram";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
type FactoryBot = { id: string; token: string; webhook_secret: string; instructions: string; status: string; trial_ends_at: string; name: string };

async function aiReply(instructions: string, message: string): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return "Salom! Hozir AI xizmati vaqtincha sozlanmoqda. Iltimos, birozdan keyin qayta yozing.";
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.6, max_tokens: 500, messages: [
        { role: "system", content: `Siz Telegram bot yordamchisisiz. Quyidagi mijoz ko‘rsatmalariga qat'iy amal qiling. O‘zbek tilida, aniq va muloyim javob bering. Ko‘rsatmalar: ${instructions}` },
        { role: "user", content: message.slice(0, 3000) },
      ] }), signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) return "Kechirasiz, hozir javob tayyorlay olmadim. Birozdan keyin urinib ko‘ring.";
    const data = await response.json() as { choices?: { message?: { content?: string } }[] };
    return String(data.choices?.[0]?.message?.content ?? "Javob topilmadi.").slice(0, 3900);
  } catch { return "Kechirasiz, AI bilan aloqa vaqtincha uzildi. Keyinroq urinib ko‘ring."; }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!UUID.test(id)) return new Response("not found", { status: 404 });
  const res = await sb(`/rest/v1/factory_bots?select=*&id=eq.${id}&limit=1`, { service: true });
  const [bot] = res.ok ? await res.json() as FactoryBot[] : [];
  const secret = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!bot || !secret || !same(secret, bot.webhook_secret)) return new Response("forbidden", { status: 403 });
  const update = await req.json().catch(() => null) as { message?: { text?: string; chat?: { id: number; type?: string } } } | null;
  const message = update?.message;
  if (!message?.chat || typeof message.text !== "string" || message.chat.type === "channel") return Response.json({ ok: true });
  const chat = message.chat.id;
  if (!(await allow(`factory:message:${id}:${chat}`, 15, 60))) return Response.json({ ok: true });
  const active = bot.status === "active" || (["trial", "payment_pending"].includes(bot.status) && new Date(bot.trial_ends_at).getTime() > Date.now());
  if (!active) {
    await send(bot.token, chat, "⏳ Bepul sinov muddati tugadi. Bot xizmatini davom ettirish uchun VITRINO saytidagi BOT FACTORY bo‘limida to‘lovni yuboring.");
    return Response.json({ ok: true });
  }
  const text = message.text.trim();
  if (text === "/start" || text === "/help") {
    await send(bot.token, chat, `Assalomu alaykum! ${bot.name} botiga xush kelibsiz. Savolingizni yozing — yordam beraman.`);
    return Response.json({ ok: true });
  }
  const answer = await aiReply(bot.instructions, text);
  await send(bot.token, chat, answer);
  return Response.json({ ok: true });
}

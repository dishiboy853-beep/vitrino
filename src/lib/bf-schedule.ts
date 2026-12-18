// Rejalashtirilgan xabar vaqtini o'qish (Toshkent vaqti, UTC+5, yozgi vaqt yo'q). Sof funksiya, testlash oson.
const TZ = 5 * 3600_000;
export type Parsed = { ok: true; runAt: Date; text: string } | { ok: false; error: string };

// Formatlar: "18:30 matn"  yoki  "25.12 18:30 matn"
export function parseSchedule(input: string, now = Date.now()): Parsed {
  const m = input.trim().match(/^(?:(\d{1,2})\.(\d{1,2})\s+)?(\d{1,2}):(\d{2})\s+([\s\S]+)$/);
  if (!m) return { ok: false, error: "Format: «18:30 xabar matni» yoki «25.12 18:30 xabar matni»" };
  const [, dd, mm, hh, mi, text] = m;
  const h = Number(hh), min = Number(mi);
  if (h > 23 || min > 59) return { ok: false, error: "Vaqt noto‘g‘ri (soat 0–23, daqiqa 0–59)." };
  const loc = new Date(now + TZ); // Toshkent "devor soati" UTC getterlarida
  let y = loc.getUTCFullYear(), mo = loc.getUTCMonth(), d = loc.getUTCDate();
  let at: number;
  if (dd) {
    mo = Number(mm) - 1; d = Number(dd);
    at = Date.UTC(y, mo, d, h, min) - TZ;
    const chk = new Date(at + TZ);
    if (chk.getUTCMonth() !== mo || chk.getUTCDate() !== d) return { ok: false, error: "Sana noto‘g‘ri." };
    if (at <= now) { y += 1; at = Date.UTC(y, mo, d, h, min) - TZ; }
  } else {
    at = Date.UTC(y, mo, d, h, min) - TZ;
    if (at <= now) at += 86400_000;
  }
  if (at - now > 30 * 86400_000) return { ok: false, error: "Ko‘pi bilan 30 kun oldinga rejalashtirish mumkin." };
  return { ok: true, runAt: new Date(at), text: text.trim().slice(0, 1000) };
}
export const fmtTashkent = (d: Date | string) => new Date(new Date(d).getTime() + TZ).toISOString().replace("T", " ").slice(0, 16);

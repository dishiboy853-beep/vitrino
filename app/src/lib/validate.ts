// Sof funksiyalar: serverda tekshirish. Testlar: tests/validate.test.mjs
export function slugify(text: string): string {
  return text.toLowerCase().replace(/[‘’ʻʼ'`]/g, "").normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export function youtubeId(input: string): string | null {
  const s = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id: string | null | undefined = null;
    if (host === "youtu.be") id = u.pathname.split("/")[1];
    else if (host === "youtube.com" || host === "youtube-nocookie.com")
      id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1];
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export const isHttps = (s: string) => {
  try { return new URL(s).protocol === "https:"; } catch { return false; }
};

export type OrderInput = {
  p_name: string; p_phone: string; p_description: string; p_consent: boolean;
  p_service_id: string | null; p_telegram: string | null; p_email: string | null;
  p_budget: string | null; p_deadline: string | null;
};

export function parseOrder(form: FormData): { data?: OrderInput; errors: Record<string, string> } {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const phone = get("phone").replace(/[\s()-]/g, "");
  const errors: Record<string, string> = {};
  if (get("name").length < 2 || get("name").length > 120) errors.name = "Ismingizni kiriting.";
  if (!/^\+?[0-9]{7,15}$/.test(phone)) errors.phone = "Telefon raqami noto‘g‘ri.";
  if (get("telegram") && !/^@?[A-Za-z0-9_]{5,32}$/.test(get("telegram"))) errors.telegram = "Username noto‘g‘ri.";
  if (get("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(get("email"))) errors.email = "Email noto‘g‘ri.";
  if (get("description").length < 10 || get("description").length > 5000)
    errors.description = "Tavsif 10–5000 belgi bo‘lsin.";
  if (get("budget").length > 100) errors.budget = "Juda uzun.";
  if (get("deadline").length > 100) errors.deadline = "Juda uzun.";
  if (form.get("consent") !== "on") errors.consent = "Rozilik kerak.";
  if (Object.keys(errors).length) return { errors };
  const service = get("service");
  return {
    errors,
    data: {
      p_name: get("name"), p_phone: phone, p_description: get("description"), p_consent: true,
      p_service_id: /^[0-9a-f-]{36}$/i.test(service) ? service : null,
      p_telegram: get("telegram") || null, p_email: get("email") || null,
      p_budget: get("budget") || null, p_deadline: get("deadline") || null,
    },
  };
}

// Kengaytmaga emas, fayl boshidagi baytlarga ishonamiz.
export function sniffFile(b: Uint8Array): { mime: string; ext: string } | null {
  const starts = (...sig: number[]) => sig.every((v, i) => b[i] === v);
  if (starts(0x25, 0x50, 0x44, 0x46)) return { mime: "application/pdf", ext: "pdf" };
  if (starts(0x89, 0x50, 0x4e, 0x47)) return { mime: "image/png", ext: "png" };
  if (starts(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...b.slice(8, 12)) === "WEBP")
    return { mime: "image/webp", ext: "webp" };
  return null;
}

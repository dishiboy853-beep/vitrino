import type { Resource } from "../config/resources.ts";
import { isHttps, slugify, youtubeId } from "./validate.ts";

export function parseResource(res: Resource, form: FormData, now = new Date()) {
  const row: Record<string, unknown> = {};
  const errors: string[] = [];
  for (const field of res.fields) {
    const raw = String(form.get(field.name) ?? "").trim();
    const fail = (msg: string) => errors.push(`${field.label}: ${msg}`);
    if (field.required && !raw) fail("to‘ldirilishi shart");
    switch (field.type) {
      case "bool": row[field.name] = form.get(field.name) === "on"; break;
      case "number":
        if (raw && !Number.isFinite(Number(raw))) fail("raqam kiriting");
        if (raw) row[field.name] = Number(raw);
        else if (field.name === "price_from") row[field.name] = null;
        break;
      case "tags": row[field.name] = [...new Set(raw.split(",").map((s) => s.trim()).filter(Boolean))]; break;
      case "gallery": {
        const urls = raw.split("\n").map((s) => s.trim()).filter(Boolean);
        if (!urls.every(isHttps)) fail("faqat https havolalar");
        row[field.name] = urls; break;
      }
      case "url": case "image": case "video":
        if (raw && !isHttps(raw)) fail("havola https:// bilan boshlansin");
        row[field.name] = raw || null; break;
      case "youtube": {
        const id = raw ? youtubeId(raw) : null;
        if (raw && !id) fail("YouTube havolasi tanilmadi");
        row[field.name] = id; break;
      }
      case "slug": {
        const value = slugify(raw || String(form.get(res.titleField) ?? ""));
        if (!value) fail("lotin harflarida slug kiriting");
        row[field.name] = value; break;
      }
      case "select": {
        const allowed = field.options?.map(([v]) => v) ?? [];
        if (!allowed.includes(raw)) fail("noto‘g‘ri qiymat");
        row[field.name] = raw; break;
      }
      case "datetime": row[field.name] = raw ? new Date(`${raw}:00+05:00`).toISOString() : null; break;
      case "date":
        if (raw && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) fail("sanani to‘g‘ri kiriting");
        if (raw) row[field.name] = raw;
        break;
      case "category": row[field.name] = raw || null; break;
      default: row[field.name] = raw || (["author_role", "category", "note", "duration_text", "cta_text", "seo_title", "seo_description"].includes(field.name) ? null : "");
    }
  }
  if (row.status === "published" && !row.published_at) row.published_at = now.toISOString();
  if (row.status === "scheduled" && !row.published_at) errors.push("Rejalashtirish uchun nashr vaqtini kiriting");
  return { row, errors };
}

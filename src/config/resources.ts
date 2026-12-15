// Admin CRUD tavsifi: bitta dvigatel barcha bo'limlarni boshqaradi.
export type FieldType = "text" | "textarea" | "slug" | "number" | "bool" | "select" | "tags" | "url"
  | "image" | "video" | "gallery" | "youtube" | "datetime" | "date" | "category";
export type Field = { name: string; label: string; type: FieldType; required?: boolean; options?: [string, string][] };
export type Resource = { table: string; title: string; one: string; titleField: string; order: string; fields: Field[] };

const status: Field = { name: "status", label: "Holat", type: "select", options: [["draft", "Qoralama"], ["published", "Nashr qilingan"], ["scheduled", "Rejalashtirilgan"]] };
const published: Field = { name: "published_at", label: "Nashr vaqti (Toshkent vaqti)", type: "datetime" };
const f = (name: string, label: string, type: FieldType = "text", required = false): Field => ({ name, label, type, required });
const slug = f("slug", "Slug (bo‘sh qoldirsangiz o‘zi yaratiladi)", "slug");
const seo = [f("seo_title", "SEO sarlavha"), f("seo_description", "SEO tavsif", "textarea")];

const post = (table: string, title: string): Resource => ({
  table, title, one: "Maqola", titleField: "title", order: "created_at.desc",
  fields: [f("title", "Sarlavha", "text", true), slug, f("excerpt", "Qisqacha", "textarea"),
    f("body", "Matn", "textarea"), f("cover_url", "Muqova rasmi", "image"), f("category", "Kategoriya"),
    f("tags", "Teglar (vergul bilan)", "tags"), status, published, ...seo],
});

export const resources: Record<string, Resource> = {
  media: {
    table: "media_items", title: "Media markazi", one: "Media", titleField: "title", order: "created_at.desc",
    fields: [
      { name: "kind", label: "Turi", type: "select", options: [["video", "Video"], ["gallery", "Galereya"], ["announcement", "E’lon"]] },
      f("title", "Sarlavha", "text", true), slug, f("description", "Tavsif", "textarea"),
      f("youtube_id", "YouTube havolasi", "youtube"), f("file_url", "Yoki video fayl (50 MB gacha)", "video"),
      f("thumbnail_url", "Muqova rasmi", "image"), f("gallery_urls", "Galereya rasmlari", "gallery"),
      f("category", "Kategoriya"), f("tags", "Teglar (vergul bilan)", "tags"), status, published,
    ],
  },
  projects: {
    table: "projects", title: "Loyihalar", one: "Loyiha", titleField: "title", order: "created_at.desc",
    fields: [
      f("title", "Nomi", "text", true), slug, f("summary", "Qisqacha tavsif", "textarea"),
      f("description", "To‘liq tavsif", "textarea"), f("category_id", "Kategoriya", "category"),
      f("technologies", "Texnologiyalar (vergul bilan)", "tags"), f("cover_url", "Muqova rasmi", "image"),
      f("video_url", "Video havolasi (https)", "url"), f("demo_url", "Demo URL", "url"), f("github_url", "GitHub URL", "url"),
      { name: "project_state", label: "Loyiha holati", type: "select", options: [["completed", "Tugallangan"], ["in_progress", "Jarayonda"], ["planned", "Rejada"]] },
      f("is_featured", "Bosh sahifada ajratib ko‘rsatish", "bool"), status, published, ...seo,
    ],
  },
  services: {
    table: "services", title: "Xizmatlar", one: "Xizmat", titleField: "title", order: "sort_order.asc",
    fields: [
      f("title", "Nomi", "text", true), slug, f("summary", "Qisqacha", "textarea"), f("description", "Tavsif", "textarea"),
      f("price_from", "Boshlang‘ich narx", "number"),
      { name: "currency", label: "Valyuta", type: "select", options: [["UZS", "UZS"], ["USD", "USD"]] },
      f("duration_text", "Muddat"), f("image_url", "Rasm", "image"), f("features", "Xususiyatlar (vergul bilan)", "tags"),
      f("cta_text", "Tugma matni"), f("is_visible", "Saytda ko‘rinsin", "bool"), f("sort_order", "Tartib", "number"),
    ],
  },
  banners: {
    table: "ads", title: "Reklama bannerlari", one: "Baner", titleField: "title", order: "created_at.desc",
    fields: [
      f("title", "Nomi (faqat adminga ko‘rinadi)", "text", true),
      { name: "placement", label: "Joylashuvi", type: "select", options: [["top", "Eng tepada (matnli chiziq)"], ["home", "Bosh sahifa (hero ostida)"], ["inline", "Loyihalar / Xizmatlar / Media sahifalari"], ["footer", "Barcha sahifalar pastida"]] },
      f("image_url", "Baner rasmi (tavsiya: 1200×300)", "image"), f("text", "Matn (tepa chiziq uchun yoki rasm ostida)", "textarea"),
      f("link_url", "Bosilganda ochiladigan havola (https://…)", "url"),
      f("starts_at", "Boshlanish vaqti (ixtiyoriy)", "datetime"), f("ends_at", "Tugash vaqti (ixtiyoriy)", "datetime"),
      f("sort_order", "Tartib", "number"), f("is_active", "Yoqilgan (saytda ko‘rinsin)", "bool"),
    ],
  },
  blog: post("blog_posts", "Blog"),
  news: post("news_posts", "Yangiliklar"),
  guides: post("guides", "Qo‘llanmalar"),
  reviews: {
    table: "reviews", title: "Sharhlar", one: "Sharh", titleField: "author_name", order: "created_at.desc",
    fields: [f("author_name", "Muallif", "text", true), f("author_role", "Lavozimi"), f("body", "Sharh", "textarea", true),
      f("rating", "Baho (1–5)", "number", true), f("is_published", "Saytda ko‘rinsin", "bool")],
  },
  socials: {
    table: "social_links", title: "Ijtimoiy tarmoqlar", one: "Havola", titleField: "platform", order: "sort_order.asc",
    fields: [
      { name: "platform", label: "Tarmoq", type: "select", options: [["telegram_channel", "Telegram kanal"], ["telegram_bot", "Telegram bot"], ["youtube", "YouTube"], ["instagram", "Instagram"], ["tiktok", "TikTok"], ["github", "GitHub"], ["linkedin", "LinkedIn"], ["facebook", "Facebook"], ["x", "X"]] },
      f("url", "Havola (https)", "url", true), f("is_visible", "Ko‘rinsin", "bool"), f("sort_order", "Tartib", "number"),
    ],
  },
  tasks: {
    table: "tasks", title: "Vazifalar", one: "Vazifa", titleField: "title", order: "created_at.desc",
    fields: [
      f("title", "Vazifa", "text", true), f("notes", "Izoh", "textarea"), f("due_at", "Muddat (Toshkent vaqti)", "datetime"),
      { name: "priority", label: "Muhimlik", type: "select", options: [["medium", "O‘rta"], ["high", "Yuqori"], ["low", "Past"]] },
      { name: "status", label: "Holat", type: "select", options: [["todo", "Qilinadi"], ["doing", "Jarayonda"], ["done", "Bajarildi"]] },
    ],
  },
  finance: {
    table: "finance_records", title: "Moliya", one: "Yozuv", titleField: "note", order: "occurred_on.desc",
    fields: [
      { name: "kind", label: "Turi", type: "select", options: [["payment", "To‘lov (kirim)"], ["advance", "Avans (kirim)"], ["contract", "Shartnoma summasi"], ["expense", "Xarajat"]] },
      f("amount", "Summa", "number", true),
      { name: "currency", label: "Valyuta", type: "select", options: [["UZS", "UZS"], ["USD", "USD"]] },
      f("occurred_on", "Sana", "date"), f("note", "Izoh"),
    ],
  },
};

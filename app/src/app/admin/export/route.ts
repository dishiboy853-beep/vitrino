import { getAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";

const tables = ["projects", "project_categories", "project_images", "services", "media_items", "blog_posts", "news_posts", "guides", "pages", "reviews", "social_links", "site_settings", "clients", "client_notes", "orders", "order_files", "order_events", "tasks", "finance_records"];

export async function GET() {
  const admin = await getAdmin();
  if (!admin) return new Response("Ruxsat yo‘q", { status: 401 });
  const dump: Record<string, unknown[]> = {};
  for (const table of tables) {
    dump[table] = [];
    for (let offset = 0; ; offset += 1000) {
      const res = await sb(`/rest/v1/${table}?select=*&limit=1000&offset=${offset}`, { token: admin.token });
      // Chala zaxira bermaymiz.
      if (!res.ok) return new Response(`Eksport bajarilmadi: ${table}`, { status: 502 });
      const rows = (await res.json()) as unknown[];
      dump[table].push(...rows);
      if (rows.length < 1000) break;
    }
  }
  return new Response(JSON.stringify(dump), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="vitrino-${new Date().toISOString().slice(0, 10)}.json"`, "Cache-Control": "no-store" } });
}

import "server-only";
import type { Media } from "@/components/media/media-gallery";
import { getCustomer } from "./customer";

// Hisobsiz mehmonga video/galereya manzillari umuman yuborilmaydi (faqat muqova va sarlavha).
export async function gateMedia(items: Media[]) {
  const c = await getCustomer();
  const open = Boolean(c && !c.blocked);
  const out = open ? items : items.map((m): Media => ({
    ...m, locked: true,
    thumbnail_url: m.thumbnail_url ?? (m.youtube_id ? `https://i.ytimg.com/vi/${m.youtube_id}/hqdefault.jpg` : (m.gallery_urls[0] ?? null)),
    youtube_id: null, file_url: null, gallery_urls: [],
  }));
  return { items: out, open };
}

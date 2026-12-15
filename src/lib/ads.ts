import { list } from "./supabase";

export type Ad = { id: string; title: string; placement: string; image_url: string | null; link_url: string | null; text: string | null };
// RLS faqat faol va vaqti kelgan reklamalarni qaytaradi.
export async function getAds(placement: Ad["placement"], limit = 3): Promise<Ad[]> {
  return list<Ad>(`ads?select=id,title,placement,image_url,link_url,text&placement=eq.${placement}&order=sort_order.asc,created_at.desc&limit=${limit}`);
}

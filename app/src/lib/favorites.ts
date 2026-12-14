import "server-only";
import { getCustomer } from "./customer";
import { sb } from "./supabase";

export async function favoriteIds(kind: "project" | "media"): Promise<string[]> {
  const c = await getCustomer();
  if (!c || c.blocked) return [];
  const res = await sb(`/rest/v1/favorites?select=item_id&user_id=eq.${c.id}&kind=eq.${kind}`, { service: true });
  return res.ok ? ((await res.json()) as { item_id: string }[]).map((r) => r.item_id) : [];
}

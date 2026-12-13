import { cache } from "react";
import { list } from "./supabase";

export type Flags = { maintenance: boolean; announcement: string; announcement_url: string };
export const flagDefaults: Flags = { maintenance: false, announcement: "", announcement_url: "" };

export const getFlags = cache(async (): Promise<Flags> => {
  const [row] = await list<{ value: Partial<Flags> }>("site_settings?select=value&key=eq.flags&scope=eq.published", { revalidate: 15 });
  return { ...flagDefaults, ...row?.value };
});

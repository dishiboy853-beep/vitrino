import { cache } from "react";
import { homeDefaults, type HomeSettings } from "@/config/site";
import { list } from "./supabase";

export const getHome = cache(async (): Promise<HomeSettings> => {
  const [row] = await list<{ value: Partial<HomeSettings> }>("site_settings?select=value&key=eq.home&scope=eq.published", { revalidate: 30 });
  return { ...homeDefaults, ...row?.value };
});

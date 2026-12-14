import { cache } from "react";
import { list } from "./supabase";

export type Music = {
  enabled: boolean; url: string; title: string; volume: number; loop: boolean;
  mode: "auto" | "manual"; // auto: birinchi bosishda o'zi boshlanadi; manual: faqat tugma
  fade: boolean; position: "left" | "right";
};
export const musicDefaults: Music = { enabled: false, url: "", title: "VITRINO", volume: 35, loop: true, mode: "auto", fade: true, position: "left" };

export const cleanMusic = (v: Partial<Music> | undefined): Music => {
  const m = { ...musicDefaults, ...v };
  const url = typeof m.url === "string" && /^(https:\/\/|\/)/.test(m.url) && !m.url.startsWith("//") ? m.url.slice(0, 500) : "";
  return {
    enabled: Boolean(m.enabled) && Boolean(url), url, title: String(m.title ?? "").slice(0, 80) || "VITRINO",
    volume: Math.min(100, Math.max(0, Math.round(Number(m.volume) || 0))), loop: Boolean(m.loop),
    mode: m.mode === "manual" ? "manual" : "auto", fade: Boolean(m.fade), position: m.position === "right" ? "right" : "left",
  };
};

export const getMusic = cache(async (): Promise<Music> => {
  const [row] = await list<{ value: Partial<Music> }>("site_settings?select=value&key=eq.music&scope=eq.published", { revalidate: 15 });
  return cleanMusic(row?.value);
});
